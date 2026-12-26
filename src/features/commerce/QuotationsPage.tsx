import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FileText, Plus, Search, Trash2, Edit3 } from 'lucide-react'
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
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Quotation } from '../../types/database'

const quotationSchema = z.object({
  leadId: z.string().optional(),
  customerId: z.string().optional(),
  title: z.string().trim().min(2, 'Indique o título do orçamento.').max(180),
  total: z.number().nonnegative().optional(),
  status: z.enum(['draft', 'sent', 'accepted', 'rejected', 'expired']),
  validUntil: z.string().optional(),
})

type QuotationFormValues = z.infer<typeof quotationSchema>

export function QuotationsPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Quotation | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Quotation | null>(null)

  const quotationsQuery = useQuery({
    queryKey: ['tenant-quotations', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('quotations')
        .select('*, leads(name), customers(name)')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Quotation[]
    },
  })

  const leadsQuery = useQuery({
    queryKey: ['tenant-leads-for-quotation', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('leads')
        .select('id, name')
        .eq('tenant_id', activeTenant!.id)
        .order('name')
      if (error) throw error
      return (data ?? []) as { id: string; name: string }[]
    },
  })

  const customersQuery = useQuery({
    queryKey: ['tenant-customers-for-quotation', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('customers')
        .select('id, name')
        .eq('tenant_id', activeTenant!.id)
        .order('name')
      if (error) throw error
      return (data ?? []) as { id: string; name: string }[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationSchema),
    defaultValues: { leadId: '', customerId: '', title: '', total: undefined, status: 'draft', validUntil: '' },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: QuotationFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload = {
        tenant_id: activeTenant.id,
        lead_id: values.leadId || null,
        customer_id: values.customerId || null,
        title: values.title,
        total_cents: values.total ?? 0,
        status: values.status,
        valid_until: values.validUntil ? new Date(values.validUntil).toISOString() : null,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('quotations').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('quotations').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Orçamento atualizado.' : 'Orçamento criado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-quotations'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (quotation: Quotation) => {
      const { error } = await requireSupabase().from('quotations').delete().eq('id', quotation.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Orçamento eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-quotations'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ leadId: '', customerId: '', title: '', total: undefined, status: 'draft', validUntil: '' })
    setModalOpen(true)
  }

  const openEdit = (quotation: Quotation) => {
    setEditing(quotation)
    reset({ leadId: quotation.lead_id ?? '', customerId: quotation.customer_id ?? '', title: quotation.title, total: quotation.total_cents ?? undefined, status: quotation.status as QuotationFormValues['status'], validUntil: quotation.valid_until ? quotation.valid_until.slice(0, 16) : '' })
    setModalOpen(true)
  }

  const filteredQuotations = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return quotationsQuery.data ?? []
    return (quotationsQuery.data ?? []).filter((q) => [q.title, q.status, q.leads?.name, q.customers?.name].some((v) => v?.toLocaleLowerCase('pt').includes(normalized)))
  }, [quotationsQuery.data, search])

  const statusLabels: Record<string, string> = {
    draft: 'Rascunho',
    sent: 'Enviado',
    accepted: 'Aceite',
    rejected: 'Rejeitado',
    expired: 'Expirado',
  }

  const columns: DataTableColumn<Quotation>[] = [
    {
      key: 'quotation',
      header: 'Orçamento',
      cell: (q) => <div><p className="font-bold text-slate-900 dark:text-white">{q.title}</p><p className="mt-0.5 text-xs text-slate-400">{q.leads?.name || q.customers?.name || '—'}</p></div>,
    },
    { key: 'status', header: 'Estado', cell: (q) => <Badge variant={q.status === 'accepted' ? 'success' : q.status === 'rejected' ? 'danger' : 'info'}>{statusLabels[q.status] ?? q.status}</Badge> },
    { key: 'total', header: 'Total', cell: (q) => formatCurrency(q.total_cents) },
    { key: 'valid', header: 'Válido até', cell: (q) => q.valid_until ? q.valid_until.slice(0, 10) : '—' },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (q) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(q)} aria-label={`Editar ${q.title}`}><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(q)} aria-label={`Eliminar ${q.title}`}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Comércio"
        title="Orçamentos"
        description="Crie e gerencie orçamentos para leads e clientes. Converta orçamentos aceites em encomendas."
        actions={<Button onClick={openCreate} disabled={!activeTenant || quotationsQuery.isLoading}><Plus className="size-4" /> Novo orçamento</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar orçamentos" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar título ou cliente" className="pl-10" />
        </div>
      </Card>

      {quotationsQuery.isLoading ? <LoadingState label="A carregar orçamentos…" /> : null}
      {quotationsQuery.isError ? <ErrorState message={getErrorMessage(quotationsQuery.error)} onRetry={() => void quotationsQuery.refetch()} /> : null}
      {!quotationsQuery.isLoading && !quotationsQuery.isError && filteredQuotations.length === 0 ? (
        <EmptyState icon={FileText} title="Nenhum orçamento cadastrado" description="Crie o primeiro orçamento." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar orçamento</Button>} />
      ) : null}
      {filteredQuotations.length > 0 ? <DataTable columns={columns} rows={filteredQuotations} rowKey={(quotation) => quotation.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar orçamento' : 'Novo orçamento'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="quotation-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar alterações' : 'Criar orçamento'}</Button></>}
      >
        <form id="quotation-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Título" error={errors.title?.message} {...register('title')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Lead" error={errors.leadId?.message} {...register('leadId')}>
              <option value="">Sem lead associado</option>
              {(leadsQuery.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
            <Select label="Cliente" error={errors.customerId?.message} {...register('customerId')}>
              <option value="">Sem cliente associado</option>
              {(customersQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <Input label="Total (AOA)" type="number" min="0" error={errors.total?.message} {...register('total', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
          <Select label="Estado" error={errors.status?.message} {...register('status')}>
            <option value="draft">Rascunho</option>
            <option value="sent">Enviado</option>
            <option value="accepted">Aceite</option>
            <option value="rejected">Rejeitado</option>
            <option value="expired">Expirado</option>
          </Select>
          <Input label="Válido até" type="datetime-local" error={errors.validUntil?.message} {...register('validUntil')} />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar orçamento"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação do orçamento <strong>{deleteTarget?.title}</strong>?</p>
      </Modal>
    </div>
  )
}
