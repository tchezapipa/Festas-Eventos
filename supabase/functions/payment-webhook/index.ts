import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const webhookSecret = Deno.env.get('PAYMENT_WEBHOOK_SECRET') || ''

const ALLOWED_STATUSES = new Set(['confirmed', 'failed', 'refunded', 'partially_refunded'])

type PaymentEvent = {
  event?: string
  payment_id?: string
  status?: string
  provider_reference?: string
  amount_cents?: number
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let mismatch = 0
  for (let index = 0; index < a.length; index += 1) {
    mismatch |= a.charCodeAt(index) ^ b.charCodeAt(index)
  }
  return mismatch === 0
}

async function computeSignature(rawBody: string, secret: string) {
  const encoder = new TextEncoder()
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody))
  return toHex(signature)
}

serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  try {
    if (!webhookSecret) {
      return json({ error: 'Webhook de pagamentos não configurado (PAYMENT_WEBHOOK_SECRET).' }, 503)
    }

    const rawBody = await req.text()
    const providedHeader =
      req.headers.get('x-signature') ??
      req.headers.get('x-hub-signature-256') ??
      req.headers.get('x-payment-signature')
    if (!providedHeader) {
      return json({ error: 'Assinatura em falta.' }, 401)
    }
    const provided = providedHeader.replace(/^sha256=/i, '').trim().toLowerCase()
    const expected = await computeSignature(rawBody, webhookSecret)

    if (!timingSafeEqual(provided, expected)) {
      return json({ error: 'Assinatura inválida.' }, 401)
    }

    const event = JSON.parse(rawBody) as PaymentEvent
    const paymentId = event.payment_id?.trim()
    const status = event.status?.trim()

    if (!paymentId || !status) {
      return json({ error: 'payment_id e status são obrigatórios.' }, 400)
    }
    if (!ALLOWED_STATUSES.has(status)) {
      return json({ error: `Estado não suportado pelo webhook: ${status}.` }, 400)
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })

    const { data: payment, error: paymentError } = await adminClient
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .maybeSingle()
    if (paymentError) throw paymentError
    if (!payment) return json({ error: 'Pagamento não encontrado.' }, 404)

    // Defesa contra eventos cruzados: se o fornecedor enviar a referência, tem de coincidir.
    if (
      event.provider_reference &&
      payment.provider_reference &&
      event.provider_reference !== payment.provider_reference
    ) {
      return json({ error: 'Referência do fornecedor não coincide com o pagamento.' }, 409)
    }

    if (payment.status === status) {
      return json({ ok: true, idempotent: true })
    }

    const patch: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    }
    if (event.provider_reference) patch.provider_reference = event.provider_reference
    if (status === 'confirmed') patch.confirmed_at = new Date().toISOString()

    const { error: updateError } = await adminClient.from('payments').update(patch).eq('id', paymentId)
    if (updateError) throw updateError

    // Recalcular o estado da encomenda com base apenas em pagamentos confirmados.
    if (payment.order_id) {
      const { data: confirmedPayments, error: sumError } = await adminClient
        .from('payments')
        .select('amount_cents')
        .eq('order_id', payment.order_id)
        .eq('status', 'confirmed')
      if (sumError) throw sumError

      const paidCents = (confirmedPayments ?? []).reduce(
        (total: number, row: { amount_cents: number | null }) => total + (row.amount_cents ?? 0),
        0,
      )

      const { data: order, error: orderError } = await adminClient
        .from('orders')
        .select('id, total_cents')
        .eq('id', payment.order_id)
        .maybeSingle()
      if (orderError) throw orderError

      if (order) {
        const totalCents = order.total_cents ?? 0
        let orderStatus = 'pending_payment'
        if (totalCents > 0 && paidCents >= totalCents) orderStatus = 'paid'
        else if (paidCents > 0) orderStatus = 'partially_paid'

        await adminClient
          .from('orders')
          .update({ paid_cents: paidCents, status: orderStatus, updated_at: new Date().toISOString() })
          .eq('id', order.id)
      }
    }

    await adminClient.from('audit_logs').insert({
      tenant_id: payment.tenant_id,
      user_id: null,
      action: 'payment.webhook',
      table_name: 'payments',
      record_id: paymentId,
      old_values: { status: payment.status },
      new_values: { status, provider_reference: event.provider_reference ?? payment.provider_reference },
    })

    return json({ ok: true, status })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado no webhook de pagamentos.'
    return json({ error: message }, 500)
  }
})
