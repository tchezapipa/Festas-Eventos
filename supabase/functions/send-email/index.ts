import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const emailApiKey = Deno.env.get('EMAIL_API_KEY')
const emailFromAddress = Deno.env.get('EMAIL_FROM_ADDRESS')
const emailApiBaseUrl = Deno.env.get('EMAIL_API_BASE_URL') || 'https://api.resend.com'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type SendEmailInput = {
  tenant_id: string
  to: string
  cc?: string
  bcc?: string
  subject: string
  body: string
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return json({ error: 'Método não permitido.' }, 405)
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return json({ error: 'Autorização em falta.' }, 401)
    }

    // Cliente com o JWT do utilizador: respeita RLS em todas as leituras.
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) {
      return json({ error: 'Sessão inválida.' }, 401)
    }

    const input = (await req.json()) as Partial<SendEmailInput>
    const tenantId = input.tenant_id?.trim()
    const to = input.to?.trim()
    const subject = input.subject?.trim()
    const body = input.body?.trim()

    if (!tenantId || !to || !subject || !body) {
      return json({ error: 'tenant_id, to, subject e body são obrigatórios.' }, 400)
    }
    if (!isEmail(to) || (input.cc && !isEmail(input.cc)) || (input.bcc && !isEmail(input.bcc))) {
      return json({ error: 'Email de destinatário inválido.' }, 400)
    }

    // Verificar associação ativa do utilizador ao tenant (isolamento multi-tenant).
    const { data: membership, error: membershipError } = await userClient
      .from('tenant_members')
      .select('tenant_id')
      .eq('tenant_id', tenantId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()

    if (membershipError) throw membershipError
    if (!membership) {
      return json({ error: 'Sem acesso a esta organização.' }, 403)
    }

    // O envio real exige credenciais do fornecedor. Nunca marcar como enviado sem entrega.
    if (!emailApiKey || !emailFromAddress) {
      return json({ error: 'Serviço de email não configurado (EMAIL_API_KEY / EMAIL_FROM_ADDRESS).' }, 503)
    }

    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })

    const response = await fetch(`${emailApiBaseUrl}/emails`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${emailApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFromAddress,
        to: [to],
        cc: input.cc ? [input.cc] : undefined,
        bcc: input.bcc ? [input.bcc] : undefined,
        subject,
        text: body,
      }),
    })

    if (!response.ok) {
      const details = await response.text()
      await adminClient.from('email_logs').insert({
        tenant_id: tenantId,
        to_email: to,
        subject,
        status: 'failed',
      })
      return json({ error: `Falha no fornecedor de email: ${response.status} ${details}` }, 502)
    }

    const providerResult = await response.json().catch(() => ({}) as Record<string, unknown>)
    const { data: log, error: logError } = await adminClient
      .from('email_logs')
      .insert({
        tenant_id: tenantId,
        to_email: to,
        subject,
        status: 'sent',
      })
      .select('id')
      .single()

    if (logError) throw logError

    return json({ id: log.id, status: 'sent', provider_response: providerResult })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado ao enviar email.'
    return json({ error: message }, 500)
  }
})
