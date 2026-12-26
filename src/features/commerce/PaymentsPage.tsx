import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Banknote, Plus, Search, Trash2, Edit3 } from 'lucide-react'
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
import type { Payment } from '../../types/database'

const paymentSchema = z.object({
  orderId: z.string().optional(),
  bookingId: z.string().optional(),
  amount: z.number().positive('O valor deve ser positivo.'),
  currency: z.string(),
  provider: z.string().optional(),
  providerReference: z.string().optional(),
  status: z.enum(['pending', 'confirmed', 'failed', 'refunded', 'partially_refunded']),
})

type PaymentFormValues = z.infer<typeof paymentSchema>

export function PaymentsPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Payment | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null)

  const paymentsQuery = useQuery({
    queryKey: ['tenant-payments', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('payments')
        .select('*, orders(id), venue_bookings(id)')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Payment[]
    },
  })

  const ordersQuery = useQuery({
    queryKey: ['tenant-orders-for-payment', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('orders')
        .select('id, total_cents, status')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as { id: string; total_cents: number | null; status: string }[]
    },
  })

  const bookingsQuery = useQuery({
    queryKey: ['tenant-bookings-for-payment', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venue_bookings')
        .select('id, price_cents, status')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as { id: string; price_cents: number | null; status: string }[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { orderId: '', bookingId: '', amount: undefined, currency: 'AOA', provider: '', providerReference: '', status: 'pending' },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: PaymentFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload = {
        tenant_id: activeTenant.id,
        order_id: values.orderId || null,
        booking_id: values.bookingId || null,
        amount_cents: values.amount,
        currency: values.currency,
        status: values.status,
        provider: values.provider || null,
        provider_reference: values.providerReference || null,
        confirmed_at: values.status === 'confirmed' ? new Date().toISOString() : null,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('payments').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('payments').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Pagamento atualizado.' : 'Pagamento registado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-payments'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (payment: Payment) => {
      const { error } = await requireSupabase().from('payments').delete().eq('id', payment.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Pagamento eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-payments'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ orderId: '', bookingId: '', amount: undefined, currency: 'AOA', provider: '', providerReference: '', status: 'pending' })
    setModalOpen(true)
  }

  const openEdit = (payment: Payment) => {
    setEditing(payment)
    reset({ orderId: payment.order_id ?? '', bookingId: payment.booking_id ?? '', amount: payment.amount_cents ?? undefined, currency: payment.currency, provider: payment.provider ?? '', providerReference: payment.provider_reference ?? '', status: payment.status as PaymentFormValues['status'] })
    setModalOpen(true)
  }

  const filteredPayments = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return paymentsQuery.data ?? []
    return (paymentsQuery.data ?? []).filter((p) => [p.provider, p.provider_reference, p.status].some((v) => v?.toLocaleLowerCase('pt').includes(normalized)))
  }, [paymentsQuery.data, search])

  const statusLabels: Record<string, string> = {
    pending: 'Pendente',
    confirmed: 'Confirmado',
    failed: 'Falhou',
    refunded: 'Reembolsado',
    partially_refunded: 'Reembolsado parcialmente',
  }

  const columns: DataTableColumn<Payment>[] = [
    {
      key: 'payment',
      header: 'Pagamento',
      cell: (p) => <div><p className="font-bold text-slate-900 dark:text-white">{p.provider || '—'}</p><p className="mt-0.5 text-xs text-slate-400">{p.provider_reference || 'Sem referência'}</p></div>,
    },
    { key: 'amount', header: 'Valor', cell: (p) => formatCurrency(p.amount_cents) },
    { key: 'currency', header: 'Moeda', cell: (p) => p.currency },
    { key: 'status', header: 'Estado', cell: (p) => <Badge variant={p.status === 'confirmed' ? 'success' : p.status === 'failed' ? 'danger' : 'info'}>{statusLabels[p.status] ?? p.status}</Badge> },
    { key: 'confirmed', header: 'Confirmado em', cell: (p) => p.confirmed_at ? p.confirmed_at.slice(0, 16) : '—' },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (p) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label="Editar pagamento"><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(p)} aria-label="Eliminar pagamento"><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Pagamentos"
        title="Pagamentos e sinal"
        description="Registre pagamentos, pagamentos parciais e sinais. Pagamentos só são confirmados após validação real do fornecedor/parceiro."
        actions={<Button onClick={openCreate} disabled={!activeTenant || paymentsQuery.isLoading}><Plus className="size-4" /> Novo pagamento</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar pagamentos" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar fornecedor ou referência" className="pl-10" />
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-400">Total recebido</p>
          <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
            {formatCurrency((paymentsQuery.data ?? []).filter((p) => p.status === 'confirmed').reduce((acc, p) => acc + (p.amount_cents ?? 0), 0))}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-400">Pendentes</p>
          <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
            {formatCurrency((paymentsQuery.data ?? []).filter((p) => p.status === 'pending').reduce((acc, p) => acc + (p.amount_cents ?? 0), 0))}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-400">Falhou</p>
          <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">
            {formatCurrency((paymentsQuery.data ?? []).filter((p) => p.status === 'failed').reduce((acc, p) => acc + (p.amount_cents ?? 0), 0))}
          </p>
        </Card>
      </div>

      {paymentsQuery.isLoading ? <LoadingState label="A carregar pagamentos…" /> : null}
      {paymentsQuery.isError ? <ErrorState message={getErrorMessage(paymentsQuery.error)} onRetry={() => void paymentsQuery.refetch()} /> : null}
      {!paymentsQuery.isLoading && !paymentsQuery.isError && filteredPayments.length === 0 ? (
        <EmptyState icon={Banknote} title="Nenhum pagamento registado" description="Registe o primeiro pagamento." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar pagamento</Button>} />
      ) : null}
      {filteredPayments.length > 0 ? <DataTable columns={columns} rows={filteredPayments} rowKey={(payment) => payment.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar pagamento' : 'Novo pagamento'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="payment-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar alterações' : 'Registar pagamento'}</Button></>}
      >
        <form id="payment-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Encomenda" error={errors.orderId?.message} {...register('orderId')}>
              <option value="">Sem encomenda associada</option>
              {(ordersQuery.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.id} — {o.status}</option>)}
            </Select>
            <Select label="Reserva de salão" error={errors.bookingId?.message} {...register('bookingId')}>
              <option value="">Sem reserva associada</option>
              {(bookingsQuery.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.id} — {b.status}</option>)}
            </Select>
          </div>
          <Input label="Valor (AOA)" type="number" min="0.01" step="0.01" error={errors.amount?.message} {...register('amount', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
          <Input label="Moeda" error={errors.currency?.message} {...register('currency')} />
          <Input label="Fornecedor de pagamento" error={errors.provider?.message} {...register('provider')} placeholder="Ex.: transferência bancária, referência, gateway" />
          <Input label="Referência do fornecedor" error={errors.providerReference?.message} {...register('providerReference')} placeholder="Referência externa" />
          <Select label="Estado" error={errors.status?.message} {...register('status')}>
            <option value="pending">Pendente</option>
            <option value="confirmed">Confirmado</option>
            <option value="failed">Falhou</option>
            <option value="refunded">Reembolsado</option>
            <option value="partially_refunded">Reembolsado parcialmente</option>
          </Select>
          <p className="text-xs text-slate-500 dark:text-slate-400">Apenas marque como "Confirmado" após validação real do parceiro de pagamento. Nunca simule confirmação.</p>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar pagamento"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação do pagamento de <strong>{formatCurrency(deleteTarget?.amount_cents)}</strong>?</p>
      </Modal>
    </div>
  )
}
