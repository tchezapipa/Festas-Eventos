import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ShoppingBag, Plus, Search, Trash2, Edit3 } from 'lucide-react'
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
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency, formatDateTime } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Order } from '../../types/database'

const orderSchema = z.object({
  customerId: z.string().min(1, 'Selecione ou cadastre um cliente.'),
  status: z.enum(['draft', 'pending_payment', 'paid', 'partially_paid', 'shipped', 'completed', 'cancelled', 'refunded']),
  total: z.number().nonnegative().optional(),
  paid: z.number().nonnegative().optional(),
  currency: z.string(),
  notes: z.string().optional(),
})

type OrderFormValues = z.infer<typeof orderSchema>

export function OrdersPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Order | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null)

  const ordersQuery = useQuery({
    queryKey: ['tenant-orders', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('orders')
        .select('*, customers(name)')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Order[]
    },
  })

  const customersQuery = useQuery({
    queryKey: ['tenant-customers-for-order', activeTenant?.id],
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
  } = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: { customerId: '', status: 'draft', total: undefined, paid: undefined, currency: 'AOA', notes: '' },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: OrderFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload = {
        tenant_id: activeTenant.id,
        customer_id: values.customerId,
        status: values.status,
        total_cents: values.total ?? 0,
        paid_cents: values.paid ?? 0,
        currency: values.currency,
        notes: values.notes || null,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('orders').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('orders').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Encomenda atualizada.' : 'Encomenda criada.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-orders'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (order: Order) => {
      const { error } = await requireSupabase().from('orders').delete().eq('id', order.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Encomenda eliminada.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-orders'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ customerId: '', status: 'draft', total: undefined, paid: undefined, currency: 'AOA', notes: '' })
    setModalOpen(true)
  }

  const openEdit = (order: Order) => {
    setEditing(order)
    reset({ customerId: order.customer_id ?? '', status: order.status as OrderFormValues['status'], total: order.total_cents ?? undefined, paid: order.paid_cents ?? undefined, currency: order.currency, notes: order.notes ?? '' })
    setModalOpen(true)
  }

  const filteredOrders = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return ordersQuery.data ?? []
    return (ordersQuery.data ?? []).filter((o) => [o.customers?.name, o.status].some((v) => v?.toLocaleLowerCase('pt').includes(normalized)))
  }, [ordersQuery.data, search])

  const statusLabels: Record<string, string> = {
    draft: 'Rascunho',
    pending_payment: 'Aguardando pagamento',
    paid: 'Paga',
    partially_paid: 'Paga parcialmente',
    shipped: 'Enviada',
    completed: 'Concluída',
    cancelled: 'Cancelada',
    refunded: 'Reembolsada',
  }

  const columns: DataTableColumn<Order>[] = [
    {
      key: 'order',
      header: 'Encomenda',
      cell: (o) => <div><p className="font-bold text-slate-900 dark:text-white">{o.customers?.name || 'Cliente'}</p><p className="mt-0.5 text-xs text-slate-400">{formatDateTime(o.created_at)}</p></div>,
    },
    { key: 'status', header: 'Estado', cell: (o) => <Badge variant={o.status === 'paid' ? 'success' : o.status === 'cancelled' ? 'danger' : 'info'}>{statusLabels[o.status] ?? o.status}</Badge> },
    { key: 'total', header: 'Total', cell: (o) => formatCurrency(o.total_cents) },
    { key: 'paid', header: 'Pago', cell: (o) => formatCurrency(o.paid_cents) },
    { key: 'currency', header: 'Moeda', cell: (o) => o.currency },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (o) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(o)} aria-label={`Editar ${o.customers?.name}`}><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(o)} aria-label={`Eliminar ${o.customers?.name}`}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Comércio"
        title="Encomendas de produtos"
        description="Gerencie encomendas, carrinho de compras, pagamentos parciais, sinal, faturas e recibos."
        actions={<Button onClick={openCreate} disabled={!activeTenant || ordersQuery.isLoading}><Plus className="size-4" /> Nova encomenda</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar encomendas" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar cliente ou estado" className="pl-10" />
        </div>
      </Card>

      {ordersQuery.isLoading ? <LoadingState label="A carregar encomendas…" /> : null}
      {ordersQuery.isError ? <ErrorState message={getErrorMessage(ordersQuery.error)} onRetry={() => void ordersQuery.refetch()} /> : null}
      {!ordersQuery.isLoading && !ordersQuery.isError && filteredOrders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="Nenhuma encomenda cadastrada" description="Crie a primeira encomenda de produto." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar encomenda</Button>} />
      ) : null}
      {filteredOrders.length > 0 ? <DataTable columns={columns} rows={filteredOrders} rowKey={(order) => order.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar encomenda' : 'Nova encomenda'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="order-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar alterações' : 'Criar encomenda'}</Button></>}
      >
        <form id="order-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Select label="Cliente" error={errors.customerId?.message} {...register('customerId')}>
            <option value="">Selecione um cliente</option>
            {(customersQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          <Select label="Estado" error={errors.status?.message} {...register('status')}>
            <option value="draft">Rascunho</option>
            <option value="pending_payment">Aguardando pagamento</option>
            <option value="paid">Paga</option>
            <option value="partially_paid">Paga parcialmente</option>
            <option value="shipped">Enviada</option>
            <option value="completed">Concluída</option>
            <option value="cancelled">Cancelada</option>
            <option value="refunded">Reembolsada</option>
          </Select>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Total (AOA)" type="number" min="0" error={errors.total?.message} {...register('total', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Pago (AOA)" type="number" min="0" error={errors.paid?.message} {...register('paid', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Moeda" error={errors.currency?.message} {...register('currency')} />
          </div>
          <Textarea label="Observações" error={errors.notes?.message} {...register('notes')} />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar encomenda"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação da encomenda de <strong>{deleteTarget?.customers?.name}</strong>?</p>
      </Modal>
    </div>
  )
}
