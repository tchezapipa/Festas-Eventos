import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const graphVersion = Deno.env.get('WHATSAPP_GRAPH_API_VERSION') || 'v23.0'
const graphBaseUrl = Deno.env.get('WHATSAPP_GRAPH_API_BASE_URL') || 'https://graph.facebook.com'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

type SendWhatsAppInput = {
  tenant_id: string
  to_number: string
  message_type: 'text' | 'template'
  content?: string
  template_name?: string
  language_code?: string
  components?: unknown[]
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Mantém apenas dígitos e o prefixo +, como exige a Cloud API.
function normalizePhone(value: string) {
  const digits = value.replace(/[^\d]/g, '')
  return digits.length > 0 ? `+${digits}` : ''
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405)

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Autorização em falta.' }, 401)

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) return json({ error: 'Sessão inválida.' }, 401)

    const input = (await req.json()) as Partial<SendWhatsAppInput>
    const tenantId = input.tenant_id?.trim()
    const toNumber = normalizePhone(input.to_number || '')
    const messageType = input.message_type

    if (!tenantId || !toNumber) {
      return json({ error: 'tenant_id e to_number são obrigatórios.' }, 400)
    }
    if (messageType !== 'text' && messageType !== 'template') {
      return json({ error: 'message_type deve ser "text" ou "template".' }, 400)
    }
    if (messageType === 'text' && !input.content?.trim()) {
      return json({ error: 'content é obrigatório para mensagens de texto.' }, 400)
    }
    if (messageType === 'template' && !input.template_name?.trim()) {
      return json({ error: 'template_name é obrigatório para templates.' }, 400)
    }

    // Isolamento: o utilizador tem de pertencer ao tenant antes de qualquer leitura sensível.
    const { data: membership, error: membershipError } = await userClient
      .from('tenant_members')
      .select('tenant_id')
      .eq('tenant_id', tenantId)
      .eq('user_id', user.id)
      .eq('status', 'active')
      .maybeSingle()
    if (membershipError) throw membershipError
    if (!membership) return json({ error: 'Sem acesso a esta organização.' }, 403)

    const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { persistSession: false },
    })

    const { data: account, error: accountError } = await adminClient
      .from('whatsapp_accounts')
      .select('id, phone_number_id, access_token_encrypted, is_active')
      .eq('tenant_id', tenantId)
      .eq('is_active', true)
      .maybeSingle()
    if (accountError) throw accountError
    if (!account?.phone_number_id || !account.access_token_encrypted) {
      return json({ error: 'Conta WhatsApp não configurada para este tenant (WhatsApp Cloud API).' }, 503)
    }

    const payload = messageType === 'text'
      ? {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: toNumber,
          type: 'text',
          text: { preview_url: false, body: input.content!.trim() },
        }
      : {
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: toNumber,
          type: 'template',
          template: {
            name: input.template_name!.trim(),
            language: { code: input.language_code || 'pt_PT' },
            components: input.components ?? undefined,
          },
        }

    const response = await fetch(
      `${graphBaseUrl}/${graphVersion}/${account.phone_number_id}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${account.access_token_encrypted}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      },
    )

    const providerResult = await response.json().catch(() => ({}) as Record<string, unknown>)
    const status = response.ok ? 'sent' : 'failed'

    const { data: log, error: logError } = await adminClient
      .from('whatsapp_messages')
      .insert({
        tenant_id: tenantId,
        whatsapp_account_id: account.id,
        to_number: toNumber,
        message_type: messageType,
        content: messageType === 'text' ? input.content!.trim() : input.template_name!.trim(),
        direction: 'outbound',
        status,
      })
      .select('id')
      .single()
    if (logError) throw logError

    if (!response.ok) {
      return json({ error: 'O fornecedor WhatsApp rejeitou a mensagem.', status, provider_response: providerResult }, 502)
    }

    return json({ id: log.id, status, provider_response: providerResult })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro inesperado no envio de WhatsApp.'
    return json({ error: message }, 500)
  }
})
