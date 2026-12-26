import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Calendar, Plus, Trash2, Edit3 } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { VenueAvailability } from '../../types/database'

const availabilitySchema = z.object({
  startAt: z.string().min(1, 'Indique a data/hora de início.'),
  endAt: z.string().min(1, 'Indique a data/hora de fim.'),
  isBlocked: z.boolean(),
})

type AvailabilityFormValues = z.infer<typeof availabilitySchema>

export function VenueAvailabilityManager() {
  const { venueId } = useParams<{ venueId: string }>()
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<VenueAvailability | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const availabilityQuery = useQuery({
    queryKey: ['venue-availability-manager', venueId!],
    enabled: Boolean(supabase && venueId),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venue_availability')
        .select('*')
        .eq('venue_id', venueId!)
        .order('start_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as VenueAvailability[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AvailabilityFormValues>({
    resolver: zodResolver(availabilitySchema),
    defaultValues: { startAt: '', endAt: '', isBlocked: false },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: AvailabilityFormValues) => {
      const payload = {
        venue_id: venueId!,
        start_at: values.startAt,
        end_at: values.endAt,
        is_blocked: values.isBlocked,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('venue_availability').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('venue_availability').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Disponibilidade atualizada.' : 'Período adicionado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['venue-availability-manager', venueId!] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (item: VenueAvailability) => {
      const { error } = await requireSupabase().from('venue_availability').delete().eq('id', item.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Período eliminado.')
      await queryClient.invalidateQueries({ queryKey: ['venue-availability-manager', venueId!] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ startAt: '', endAt: '', isBlocked: false })
    setModalOpen(true)
  }

  const openEdit = (item: VenueAvailability) => {
    setEditing(item)
    reset({ startAt: item.start_at.slice(0, 16), endAt: item.end_at.slice(0, 16), isBlocked: item.is_blocked })
    setModalOpen(true)
  }

  const columns: DataTableColumn<VenueAvailability>[] = [
    {
      key: 'period',
      header: 'Período',
      cell: (item) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{formatDateTime(item.start_at)}</p>
          <p className="mt-0.5 text-xs text-slate-400">até {formatDateTime(item.end_at)}</p>
        </div>
      ),
    },
    { key: 'type', header: 'Tipo', cell: (item) => <Badge variant={item.is_blocked ? 'danger' : 'success'}>{item.is_blocked ? 'Bloqueado' : 'Disponível'}</Badge> },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      cell: (item) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(item)} aria-label="Editar"><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => deleteMutation.mutate(item)} aria-label="Eliminar"><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Disponibilidade"
        title="Gerir períodos do salão"
        description="Defina quando o espaço está disponível ou bloqueado. Reservas confirmadas impedem sobreposição."
        actions={<Button onClick={openCreate} disabled={!activeTenant || availabilityQuery.isLoading}><Plus className="size-4" /> Novo período</Button>}
      />

      {availabilityQuery.isLoading ? <LoadingState label="A carregar períodos…" /> : null}
      {availabilityQuery.isError ? <ErrorState message={getErrorMessage(availabilityQuery.error)} onRetry={() => void availabilityQuery.refetch()} /> : null}
      {!availabilityQuery.isLoading && !availabilityQuery.isError && (availabilityQuery.data?.length ?? 0) === 0 ? (
        <EmptyState icon={Calendar} title="Sem períodos definidos" description="Adicione o primeiro período de disponibilidade para este salão." action={<Button onClick={openCreate}><Plus className="size-4" /> Criar período</Button>} />
      ) : null}
      {availabilityQuery.data && availabilityQuery.data.length > 0 ? (
        <DataTable columns={columns} rows={availabilityQuery.data} rowKey={(item) => item.id} />
      ) : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar período' : 'Novo período de disponibilidade'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="availability-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar' : 'Criar período'}</Button></>}
      >
        <form id="availability-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Início" type="datetime-local" error={errors.startAt?.message} {...register('startAt')} />
            <Input label="Fim" type="datetime-local" error={errors.endAt?.message} {...register('endAt')} />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-4 rounded border-slate-300" {...register('isBlocked')} /> Bloquear este período
          </label>
        </form>
      </Modal>
    </div>
  )
}
