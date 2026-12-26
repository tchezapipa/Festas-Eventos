import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BriefcaseBusiness, Edit3, Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useTenant } from '../../contexts/TenantContext'
import { LEAD_STATUSES } from '../../lib/constants'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency, formatDateTime } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Lead } from '../../types/database'

const leadSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do contacto.').max(180),
  email: z.union([z.email('Email inválido.'), z.literal('')]).optional(),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(180).optional(),
  interest: z.string().trim().min(2, 'Descreva o interesse.').max(500),
  status: z.enum(LEAD_STATUSES),
  score: z.number().int().min(0).max(100),
  estimatedBudget: z.number().nonnegative().optional(),
  nextActionAt: z.string().optional(),
})

type LeadFormValues = z.infer<typeof leadSchema>

type LeadPayload = {
  tenant_id: string
  name: string
  email: string | null
  phone: string | null
  company: string | null
  interest: string
  status: string
  score: number
  estimated_budget: number | null
  owner_id: string | null
  next_action_at: string | null
}

const statusLabels: Record<string, string> = {
  new: 'Novo',
  contacted: 'Contactado',
  qualified: 'Qualificado',
  negotiation: 'Em negociação',
  proposal_sent: 'Proposta enviada',
  won: 'Fechado',
  lost: 'Perdido',
}

export function LeadsPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [editing, setEditing] = useState<Lead | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null)

  const leadsQuery = useQuery({
    queryKey: ['tenant-leads', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('leads')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Lead[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormValues>({
    resolver: zodResolver(leadSchema),
    defaultValues: {
      name: '', email: '', phone: '', company: '', interest: '', status: 'new', score: 0,
      estimatedBudget: undefined, nextActionAt: '',
    },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: LeadFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload: LeadPayload = {
        tenant_id: activeTenant.id,
        name: values.name,
        email: values.email || null,
        phone: values.phone || null,
        company: values.company || null,
        interest: values.interest,
        status: values.status,
        score: values.score,
        estimated_budget: values.estimatedBudget ?? null,
        owner_id: editing?.owner_id ?? null,
        next_action_at: values.nextActionAt ? new Date(values.nextActionAt).toISOString() : null,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('leads').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('leads').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Lead atualizado.' : 'Lead criado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-leads'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (lead: Lead) => {
      const { error } = await requireSupabase().from('leads').delete().eq('id', lead.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Lead eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-leads'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ name: '', email: '', phone: '', company: '', interest: '', status: 'new', score: 0, estimatedBudget: undefined, nextActionAt: '' })
    setModalOpen(true)
  }

  const openEdit = (lead: Lead) => {
    setEditing(lead)
    reset({
      name: lead.name,
      email: lead.email ?? '',
      phone: lead.phone ?? '',
      company: lead.company ?? '',
      interest: lead.interest ?? '',
      status: (LEAD_STATUSES.includes(lead.status as typeof LEAD_STATUSES[number]) ? lead.status : 'new') as typeof LEAD_STATUSES[number],
      score: lead.score,
      estimatedBudget: lead.estimated_budget ?? undefined,
      nextActionAt: lead.next_action_at ? lead.next_action_at.slice(0, 16) : '',
    })
    setModalOpen(true)
  }

  const filteredLeads = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    return (leadsQuery.data ?? []).filter((lead) => {
      const matchesSearch = !normalized || [lead.name, lead.email, lead.phone, lead.company, lead.interest]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalized))
      const matchesStatus = !statusFilter || lead.status === statusFilter
      return matchesSearch && matchesStatus
    })
  }, [leadsQuery.data, search, statusFilter])

  const columns: DataTableColumn<Lead>[] = [
    {
      key: 'lead', header: 'Contacto',
      cell: (lead) => <div><p className="font-bold text-slate-900 dark:text-white">{lead.name}</p><p className="mt-0.5 text-xs text-slate-400">{lead.company || lead.email || lead.phone || 'Sem contacto'}</p></div>,
    },
    { key: 'interest', header: 'Interesse', cell: (lead) => <span className="line-clamp-2 max-w-64">{lead.interest || '—'}</span> },
    { key: 'status', header: 'Pipeline', cell: (lead) => <Badge variant={lead.status === 'won' ? 'success' : lead.status === 'lost' ? 'danger' : 'info'}>{statusLabels[lead.status] ?? lead.status}</Badge> },
    { key: 'budget', header: 'Orçamento', cell: (lead) => formatCurrency(lead.estimated_budget) },
    { key: 'score', header: 'Pontuação', cell: (lead) => `${lead.score}/100` },
    { key: 'next', header: 'Próxima ação', cell: (lead) => formatDateTime(lead.next_action_at) },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (lead) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(lead)} aria-label={`Editar ${lead.name}`}><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(lead)} aria-label={`Eliminar ${lead.name}`}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CRM"
        title="Leads e oportunidades"
        description="Centralize contactos reais, acompanhe o pipeline comercial e registe a próxima ação."
        actions={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Novo lead</Button>}
      />

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input aria-label="Pesquisar leads" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar nome, empresa ou contacto" className="pl-10" />
          </div>
          <Select aria-label="Filtrar pipeline" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">Todos os estados</option>
            {LEAD_STATUSES.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
          </Select>
        </div>
      </Card>

      {leadsQuery.isLoading ? <LoadingState label="A carregar o pipeline…" /> : null}
      {leadsQuery.isError ? <ErrorState message={getErrorMessage(leadsQuery.error)} onRetry={() => void leadsQuery.refetch()} /> : null}
      {!leadsQuery.isLoading && !leadsQuery.isError && filteredLeads.length === 0 ? (
        <EmptyState icon={BriefcaseBusiness} title="Nenhum lead encontrado" description="Crie um lead ou utilize os formulários públicos para receber pedidos reais." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar lead</Button>} />
      ) : null}
      {filteredLeads.length > 0 ? <DataTable columns={columns} rows={filteredLeads} rowKey={(lead) => lead.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar lead' : 'Novo lead'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="lead-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar' : 'Criar lead'}</Button></>}
      >
        <form id="lead-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Nome" error={errors.name?.message} {...register('name')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
            <Input label="Telefone / WhatsApp" error={errors.phone?.message} {...register('phone')} />
          </div>
          <Input label="Empresa" error={errors.company?.message} {...register('company')} />
          <Textarea label="Interesse / necessidade" error={errors.interest?.message} {...register('interest')} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Estado do pipeline" error={errors.status?.message} {...register('status')}>
              {LEAD_STATUSES.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
            </Select>
            <Input label="Pontuação" type="number" min="0" max="100" error={errors.score?.message} {...register('score', { setValueAs: (value) => Number(value) })} />
            <Input label="Orçamento estimado (AOA)" type="number" min="0" error={errors.estimatedBudget?.message} {...register('estimatedBudget', { setValueAs: (value) => value === '' ? undefined : Number(value) })} />
          </div>
          <Input label="Próxima ação" type="datetime-local" error={errors.nextActionAt?.message} {...register('nextActionAt')} />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar lead"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação de <strong>{deleteTarget?.name}</strong>?</p>
      </Modal>
    </div>
  )
}
