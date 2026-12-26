import { useMutation, useQuery } from '@tanstack/react-query'
import { MessageCircleMore, Send } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'
import { Input } from '../ui/Input'
import { Textarea } from '../ui/Textarea'
import { getErrorMessage } from '../../lib/errors'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Tenant } from '../../types/database'

export function LeadRequestCard({ tenantId, interest }: { tenantId: string; interest: string }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [message, setMessage] = useState(`Olá, gostaria de receber mais informações sobre ${interest}.`)

  const tenantQuery = useQuery({
    queryKey: ['public-tenant', tenantId],
    enabled: Boolean(supabase),
    queryFn: async () => {
      const { data, error } = await requireSupabase().from('tenants').select('*').eq('id', tenantId).maybeSingle()
      if (error) throw error
      return data as Tenant | null
    },
  })

  const createLead = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('Indique o seu nome.')
      if (!email.trim() && !phone.trim()) throw new Error('Indique email ou telefone.')
      const { error } = await requireSupabase().from('leads').insert({
        tenant_id: tenantId,
        name: name.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
        company: null,
        interest,
        status: 'new',
        score: 0,
        estimated_budget: null,
        owner_id: null,
        next_action_at: null,
      })
      if (error) throw error
    },
    onSuccess: () => {
      toast.success('Pedido enviado ao fornecedor. O contacto será registado no CRM.')
      setName('')
      setEmail('')
      setPhone('')
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const whatsappNumber = tenantQuery.data?.whatsapp_number?.replace(/\D/g, '')

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Send className="size-4 text-brand-600" /> Solicitar orçamento</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-6 text-slate-500 dark:text-slate-400">
          O pedido é criado no CRM de <strong className="text-slate-700 dark:text-slate-200">{tenantQuery.data?.name ?? 'fornecedor'}</strong>. Nenhum pagamento é confirmado por este formulário.
        </p>
        <form className="mt-5 space-y-4" onSubmit={(event) => { event.preventDefault(); createLead.mutate() }}>
          <Input label="Nome" required value={name} onChange={(event) => setName(event.target.value)} placeholder="O seu nome" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="email@exemplo.ao" />
            <Input label="Telefone / WhatsApp" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+244 ..." />
          </div>
          <Textarea label="Mensagem" value={message} onChange={(event) => setMessage(event.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" loading={createLead.isPending} className="flex-1"><Send className="size-4" /> Enviar pedido</Button>
            {whatsappNumber ? (
              <a
                href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(`${message}\n\nReferência: ${interest}`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 text-sm font-bold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300"
              >
                <MessageCircleMore className="size-4" /> WhatsApp
              </a>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
