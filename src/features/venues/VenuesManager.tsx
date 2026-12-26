import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, CalendarDays, Plus, Search, Trash2, Edit3 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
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
import { Textarea } from '../../components/ui/Textarea'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { slugify } from '../../lib/slug'
import { formatCurrency } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Venue } from '../../types/database'

const venueSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do salão.').max(180),
  description: z.string().trim().max(3000).optional(),
  address: z.string().trim().max(300).optional(),
  province: z.string().trim().max(100).optional(),
  municipality: z.string().trim().max(100).optional(),
  neighborhood: z.string().trim().max(100).optional(),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  maxCapacity: z.number().int().positive('A capacidade deve ser positiva.'),
  priceHour: z.number().nonnegative().optional(),
  priceHalfDay: z.number().nonnegative().optional(),
  priceFullDay: z.number().nonnegative().optional(),
  isPublished: z.boolean(),
})

type VenueFormValues = z.infer<typeof venueSchema>

type VenuePayload = {
  tenant_id: string
  name: string
  slug: string
  description: string | null
  address: string | null
  province: string | null
  municipality: string | null
  neighborhood: string | null
  latitude: number | null
  longitude: number | null
  max_capacity: number
  price_hour: number | null
  price_half_day: number | null
  price_full_day: number | null
  is_published: boolean
}

export function VenuesManager() {
  const { activeTenant } = useTenant()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Venue | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Venue | null>(null)

  const venuesQuery = useQuery({
    queryKey: ['tenant-venues-manager', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venues')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Venue[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<VenueFormValues>({
    resolver: zodResolver(venueSchema),
    defaultValues: { name: '', description: '', address: '', province: '', municipality: '', neighborhood: '', latitude: undefined, longitude: undefined, maxCapacity: 50, priceHour: undefined, priceHalfDay: undefined, priceFullDay: undefined, isPublished: false },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: VenueFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload: VenuePayload = {
        tenant_id: activeTenant.id,
        name: values.name,
        slug: slugify(values.name),
        description: values.description || null,
        address: values.address || null,
        province: values.province || null,
        municipality: values.municipality || null,
        neighborhood: values.neighborhood || null,
        latitude: values.latitude ?? null,
        longitude: values.longitude ?? null,
        max_capacity: values.maxCapacity,
        price_hour: values.priceHour ?? null,
        price_half_day: values.priceHalfDay ?? null,
        price_full_day: values.priceFullDay ?? null,
        is_published: values.isPublished,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('venues').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('venues').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Salão atualizado.' : 'Salão criado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-venues-manager'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (venue: Venue) => {
      const { error } = await requireSupabase().from('venues').delete().eq('id', venue.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Salão eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-venues-manager'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ name: '', description: '', address: '', province: '', municipality: '', neighborhood: '', latitude: undefined, longitude: undefined, maxCapacity: 50, priceHour: undefined, priceHalfDay: undefined, priceFullDay: undefined, isPublished: false })
    setModalOpen(true)
  }

  const openEdit = (venue: Venue) => {
    setEditing(venue)
    reset({ name: venue.name, description: venue.description ?? '', address: venue.address ?? '', province: venue.province ?? '', municipality: venue.municipality ?? '', neighborhood: venue.neighborhood ?? '', latitude: venue.latitude ?? undefined, longitude: venue.longitude ?? undefined, maxCapacity: venue.max_capacity, priceHour: venue.price_hour ?? undefined, priceHalfDay: venue.price_half_day ?? undefined, priceFullDay: venue.price_full_day ?? undefined, isPublished: venue.is_published })
    setModalOpen(true)
  }

  const filteredVenues = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return venuesQuery.data ?? []
    return (venuesQuery.data ?? []).filter((venue) => [venue.name, venue.description, venue.municipality].some((value) => value?.toLocaleLowerCase('pt').includes(normalized)))
  }, [venuesQuery.data, search])

  const columns: DataTableColumn<Venue>[] = [
    { key: 'name', header: 'Salão', cell: (venue) => <div><p className="font-bold text-slate-900 dark:text-white">{venue.name}</p><p className="mt-0.5 text-xs text-slate-400">{venue.neighborhood || venue.municipality || 'Localização não definida'}</p></div> },
    { key: 'capacity', header: 'Capacidade', cell: (venue) => `${venue.max_capacity} pessoas` },
    { key: 'price', header: 'Dia completo', cell: (venue) => formatCurrency(venue.price_full_day) },
    { key: 'status', header: 'Estado', cell: (venue) => <Badge variant={venue.is_published ? 'success' : 'warning'}>{venue.is_published ? 'Publicado' : 'Rascunho'}</Badge> },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (venue) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/app/salao/${venue.id}/disponibilidade`)} aria-label={`Disponibilidade de ${venue.name}`}><CalendarDays className="size-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => openEdit(venue)} aria-label={`Editar ${venue.name}`}><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(venue)} aria-label={`Eliminar ${venue.name}`}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Espaços"
        title="Salões e venues"
        description="Cadastre capacidade, localização, preços por hora, meio-dia ou dia e publique o espaço."
        actions={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Novo salão</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar salões" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar salão ou município" className="pl-10" />
        </div>
      </Card>

      {venuesQuery.isLoading ? <LoadingState label="A carregar os salões…" /> : null}
      {venuesQuery.isError ? <ErrorState message={getErrorMessage(venuesQuery.error)} onRetry={() => void venuesQuery.refetch()} /> : null}
      {!venuesQuery.isLoading && !venuesQuery.isError && filteredVenues.length === 0 ? (
        <EmptyState icon={Building2} title="Nenhum salão cadastrado" description="Adicione o primeiro venue com capacidade, localização e modality de preço." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar salão</Button>} />
      ) : null}
      {filteredVenues.length > 0 ? <DataTable columns={columns} rows={filteredVenues} rowKey={(venue) => venue.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar salão' : 'Novo salão'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="venue-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar alterações' : 'Criar salão'}</Button></>}
      >
        <form id="venue-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Nome" error={errors.name?.message} {...register('name')} />
          <Textarea label="Descrição" error={errors.description?.message} {...register('description')} />
          <Input label="Endereço" error={errors.address?.message} {...register('address')} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Província" error={errors.province?.message} {...register('province')} />
            <Input label="Município" error={errors.municipality?.message} {...register('municipality')} />
            <Input label="Bairro" error={errors.neighborhood?.message} {...register('neighborhood')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Latitude" type="number" step="any" error={errors.latitude?.message} {...register('latitude', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Longitude" type="number" step="any" error={errors.longitude?.message} {...register('longitude', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
          </div>
          <Input label="Capacidade máxima" type="number" min="1" error={errors.maxCapacity?.message} {...register('maxCapacity', { setValueAs: (v) => Number(v) })} />
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Preço/hora (AOA)" type="number" min="0" error={errors.priceHour?.message} {...register('priceHour', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Preço/meio-dia (AOA)" type="number" min="0" error={errors.priceHalfDay?.message} {...register('priceHalfDay', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
            <Input label="Preço/dia (AOA)" type="number" min="0" error={errors.priceFullDay?.message} {...register('priceFullDay', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-4 rounded border-slate-300" {...register('isPublished')} /> Publicar este salão
          </label>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar salão"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação de <strong>{deleteTarget?.name}</strong>? Reservas existentes podem impedir esta operação.</p>
      </Modal>
    </div>
  )
}
