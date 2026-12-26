import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const verifyToken = Deno.env.get('WHATSAPP_WEBHOOK_VERIFY_TOKEN') || ''

type WhatsAppWebhookBody = {
  object?: string
  entry?: Array<{
    changes?: Array<{
      field?: string
      value?: {
        metadata?: { phone_number_id?: string }
        messages?: Array<{
          id?: string
          from?: string
          type?: string
          text?: { body?: string }
          button?: { text?: string }
          interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } }
          image?: { caption?: string }
        }>
      }
    }>
  }>
}

serve(async (req) => {
  // Verificação do webhook pela Meta (hub.challenge).
  if (req.method === 'GET') {
    const url = new URL(req.url)
    const mode = url.searchParams.get('hub.mode')
    const token = url.searchParams.get('hub.verify_token')
    const challenge = url.searchParams.get('hub.challenge')

    if (!verifyToken) {
      return new Response('Webhook não configurado (WHATSAPP_WEBHOOK_VERIFY_TOKEN).', { status: 503 })
    }
    if (mode === 'subscribe' && token === verifyToken && challenge) {
      return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } })
    }
    return new Response('Forbidden', { status: 403 })
  }

  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  try {
    const body = (await req.json()) as WhatsAppWebhookBody
    if (body.object !== 'whatsapp_business_account') {
      // Responder 200 evita reenvios infinitos da Meta para eventos irrelevantes.
      return new Response('OK', { status: 200 })
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })

    for (const entry of body.entry ?? []) {
      for (const change of entry.changes ?? []) {
        const value = change.value
        const phoneNumberId = value?.metadata?.phone_number_id
        if (!phoneNumberId) continue

        const { data: account, error: accountError } = await adminClient
          .from('whatsapp_accounts')
          .select('id, tenant_id')
          .eq('phone_number_id', phoneNumberId)
          .eq('is_active', true)
          .maybeSingle()
        if (accountError || !account) continue

        for (const message of value?.messages ?? []) {
          const content =
            message.text?.body ??
            message.button?.text ??
            message.interactive?.button_reply?.title ??
            message.interactive?.list_reply?.title ??
            message.image?.caption ??
            null

          await adminClient.from('whatsapp_messages').insert({
            tenant_id: account.tenant_id,
            whatsapp_account_id: account.id,
            to_number: message.from ? `+${message.from.replace(/[^\d]/g, '')}` : '',
            message_type: message.type || 'unknown',
            content,
            direction: 'inbound',
            status: 'received',
          })
        }
      }
    }

    return new Response('OK', { status: 200 })
  } catch (error) {
    // Sempre 200 para o webhook, mas registar o erro localmente no runtime.
    console.error('whatsapp-webhook error', error)
    return new Response('OK', { status: 200 })
  }
})
