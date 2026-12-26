import { requireSupabase } from '../lib/supabase'
import type { EmailLog } from '../types/database'

export type SendEmailInput = {
  tenantId: string
  to: string
  subject: string
  body: string
  cc?: string
  bcc?: string
}

export type SendEmailResult = {
  id: string
  status: 'sent' | 'queued'
}

/**
 * Envia um email transacional através da Edge Function `send-email`.
 * A função valida a sessão, o tenant e o consentimento, entrega via Resend
 * (quando configurado) e registra o resultado em `email_logs`.
 */
export async function sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
  const { data, error } = await requireSupabase().functions.invoke<SendEmailResult>('send-email', {
    body: {
      tenant_id: input.tenantId,
      to: input.to,
      cc: input.cc || undefined,
      bcc: input.bcc || undefined,
      subject: input.subject,
      body: input.body,
    },
  })

  if (error) throw error
  if (!data) throw new Error('A função de email não devolveu confirmação.')
  return data
}

/** Histórico de emails enviados pelo tenant (auditoria e suporte). */
export async function listEmailLogs(tenantId: string, limit = 25): Promise<EmailLog[]> {
  const { data, error } = await requireSupabase()
    .from('email_logs')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return (data ?? []) as EmailLog[]
}
