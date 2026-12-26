import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Plus, Search, Trash2, Edit3 } from 'lucide-react'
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
import type { VenueBooking } from '../../types/database'

const bookingSchema = z.object({
  venueId: z.string().min(1, 'Selecione um salão.'),
  customerId: z.string().optional(),
  startAt: z.string().min(1, 'Indique a data/hora de início.'),
  endAt: z.string().min(1, 'Indique a data/hora de fim.'),
  price: z.number().nonnegative().optional(),
  deposit: z.number().nonnegative().optional(),
  caucao: z.number().nonnegative().optional(),
  notes: z.string().optional(),
})

type BookingFormValues = z.infer<typeof bookingSchema>

export function VenueBookingsPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<VenueBooking | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<VenueBooking | null>(null)

  const bookingsQuery = useQuery({
    queryKey: ['tenant-venue-bookings', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venue_bookings')
        .select('*, venues(name), customers(name)')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as VenueBooking[]
    },
  })

  const venuesQuery = useQuery({
    queryKey: ['tenant-venues-for-booking', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venues')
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
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingSchema),
    defaultValues: { venueId: '', customerId: '', startAt: '', endAt: '', price: undefined, deposit: undefined, caucao: undefined, notes: '' },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: BookingFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload = {
        tenant_id: activeTenant.id,
        venue_id: values.venueId,
        customer_id: values.customerId || null,
        status: 'pending' as const,
        start_at: values.startAt,
        end_at: values.endAt,
        price_cents: values.price ?? 0,
        deposit_cents: values.deposit ?? 0,
        caucao_cents: values.caucao ?? 0,
        notes: values.notes || null,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('venue_bookings').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('venue_bookings').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Reserva atualizada.' : 'Reserva criada.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-venue-bookings'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (booking: VenueBooking) => {
      const { error } = await requireSupabase().from('venue_bookings').delete().eq('id', booking.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Reserva eliminada.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-venue-bookings'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ venueId: '', customerId: '', startAt: '', endAt: '', price: undefined, deposit: undefined, caucao: undefined, notes: '' })
    setModalOpen(true)
  }

  const openEdit = (booking: VenueBooking) => {
    setEditing(booking)
    reset({ venueId: booking.venue_id, customerId: booking.customer_id ?? '', startAt: booking.start_at.slice(0, 16), endAt: booking.end_at.slice(0, 16), price: booking.price_cents ?? undefined, deposit: booking.deposit_cents ?? undefined, caucao: booking.caucao_cents ?? undefined, notes: booking.notes ?? '' })
    setModalOpen(true)
  }

  const filteredBookings = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return bookingsQuery.data ?? []
    return (bookingsQuery.data ?? []).filter((b) => [b.venues?.name, b.notes].some((v) => v?.toLocaleLowerCase('pt').includes(normalized)))
  }, [bookingsQuery.data, search])

  const statusLabels: Record<string, string> = {
    pending: 'Pendente',
    confirmed: 'Confirmada',
    completed: 'Concluída',
    cancelled: 'Cancelada',
    refunded: 'Reembolsada',
  }

  const columns: DataTableColumn<VenueBooking>[] = [
    {
      key: 'booking',
      header: 'Reserva',
      cell: (b) => <div><p className="font-bold text-slate-900 dark:text-white">{b.venues?.name || 'Salão'}</p><p className="mt-0.5 text-xs text-slate-400">{formatDateTime(b.start_at)} → {formatDateTime(b.end_at)}</p></div>,
    },
    { key: 'status', header: 'Estado', cell: (b) => <Badge variant={b.status === 'confirmed' ? 'success' : b.status === 'cancelled' ? 'danger' : 'info'}>{statusLabels[b.status] ?? b.status}</Badge> },
    { key: 'price', header: 'Preço', cell: (b) => formatCurrency(b.price_cents) },
    { key: 'deposit', header: 'Sinal', cell: (b) => formatCurrency(b.deposit_cents) },
    { key: 'caucao', header: 'Caução', cell: (b) => formatCurrency(b.caucao_cents) },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (b) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(b)} aria-label={`Editar ${b.venues?.name}`}><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(b)} aria-label={`Eliminar ${b.venues?.name}`}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reservas"
        title="Reservas de salões"
        description="Gerencie reservas por hora, meio-dia, dia completo e pacotes personalizados. A sobreposição de reservas é impedida automaticamente."
        actions={<Button onClick={openCreate} disabled={!activeTenant || bookingsQuery.isLoading}><Plus className="size-4" /> Nova reserva</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar reservas" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar salão ou notas" className="pl-10" />
        </div>
      </Card>

      {bookingsQuery.isLoading ? <LoadingState label="A carregar reservas…" /> : null}
      {bookingsQuery.isError ? <ErrorState message={getErrorMessage(bookingsQuery.error)} onRetry={() => void bookingsQuery.refetch()} /> : null}
      {!bookingsQuery.isLoading && !bookingsQuery.isError && filteredBookings.length === 0 ? (
        <EmptyState icon={Calendar} title="Nenhuma reserva cadastrada" description="Crie a primeira reserva de salão." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar reserva</Button>} />
      ) : null}
      {filteredBookings.length > 0 ? <DataTable columns={columns} rows={filteredBookings} rowKey={(booking) => booking.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar reserva' : 'Nova reserva de salão'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="booking-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar alterações' : 'Criar reserva'}</Button></>}
      >
        <form id="booking-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Select label="Salão" error={errors.venueId?.message} {...register('venueId')}>
            <option value="">Selecione um salão</option>
            {(venuesQuery.data ?? []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </Select>
          <Input label="Cliente" error={errors.customerId?.message} {...register('customerId')} placeholder="Nome do cliente" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Início" type="datetime-local" error={errors.startAt?.message} {...register('startAt')} />
            <Input label="Fim" type="datetime-local" error={errors.endAt?.message} {...register('endAt')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Preço total (AOA)" type="number" min="0" error={errors.price?.message} {...register('price', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Sinal (AOA)" type="number" min="0" error={errors.deposit?.message} {...register('deposit', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Caução (AOA)" type="number" min="0" error={errors.caucao?.message} {...register('caucao', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
          </div>
          <Textarea label="Observações" error={errors.notes?.message} {...register('notes')} />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar reserva"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação da reserva de <strong>{deleteTarget?.venues?.name}</strong>?</p>
      </Modal>
    </div>
  )
}
