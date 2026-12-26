import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Search, Trash2, Edit3, Building2 } from 'lucide-react'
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
import { formatCurrency } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Service } from '../../types/database'

const serviceSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do serviço.').max(180),
  description: z.string().trim().max(3000).optional(),
  providerId: z.string().optional(),
  categoryId: z.string().optional(),
  price: z.number().nonnegative().optional(),
  isPublished: z.boolean(),
})

type ServiceFormValues = z.infer<typeof serviceSchema>

export function ServicesPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Service | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Service | null>(null)

  const servicesQuery = useQuery({
    queryKey: ['tenant-services', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('services')
        .select('*, service_providers(name), categories(name)')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Service[]
    },
  })

  const providersQuery = useQuery({
    queryKey: ['tenant-service-providers', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('service_providers')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return (data ?? []) as { id: string; name: string }[]
    },
  })

  const categoriesQuery = useQuery({
    queryKey: ['tenant-service-categories', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('categories')
        .select('*')
        .or(`tenant_id.is.null,tenant_id.eq.${activeTenant!.id}`)
        .eq('is_active', true)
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
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: { name: '', description: '', providerId: '', categoryId: '', price: undefined, isPublished: false },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: ServiceFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload = {
        tenant_id: activeTenant.id,
        name: values.name,
        description: values.description || null,
        service_provider_id: values.providerId || null,
        category_id: values.categoryId || null,
        price_cents: values.price ?? null,
        is_published: values.isPublished,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('services').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('services').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Serviço atualizado.' : 'Serviço criado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-services'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (service: Service) => {
      const { error } = await requireSupabase().from('services').delete().eq('id', service.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Serviço eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-services'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ name: '', description: '', providerId: '', categoryId: '', price: undefined, isPublished: false })
    setModalOpen(true)
  }

  const openEdit = (service: Service) => {
    setEditing(service)
    reset({ name: service.name, description: service.description ?? '', providerId: service.service_provider_id ?? '', categoryId: service.category_id ?? '', price: service.price_cents ?? undefined, isPublished: service.is_published })
    setModalOpen(true)
  }

  const filteredServices = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return servicesQuery.data ?? []
    return (servicesQuery.data ?? []).filter((s) => [s.name, s.description].some((v) => v?.toLocaleLowerCase('pt').includes(normalized)))
  }, [servicesQuery.data, search])

  const columns: DataTableColumn<Service>[] = [
    {
      key: 'name',
      header: 'Serviço',
      cell: (s) => <div><p className="font-bold text-slate-900 dark:text-white">{s.name}</p><p className="mt-0.5 text-xs text-slate-400">{s.service_provider?.name || '—'}</p></div>,
    },
    { key: 'price', header: 'Preço', cell: (s) => formatCurrency(s.price_cents) },
    { key: 'status', header: 'Estado', cell: (s) => <Badge variant={s.is_published ? 'success' : 'warning'}>{s.is_published ? 'Publicado' : 'Rascunho'}</Badge> },
    {
      key: 'actions', header: 'Ações', className: 'text-right',
      cell: (s) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(s)} aria-label={`Editar ${s.name}`}><Edit3 className="size-4" /></Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(s)} aria-label={`Eliminar ${s.name}`}><Trash2 className="size-4" /></Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Serviços"
        title="Serviços contratáveis"
        description="Cadastre decoração, catering, fotografia, filmagem e outros serviços oferecidos pela sua organização."
        actions={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Novo serviço</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar serviços" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar serviço ou fornecedor" className="pl-10" />
        </div>
      </Card>

      {servicesQuery.isLoading ? <LoadingState label="A carregar serviços…" /> : null}
      {servicesQuery.isError ? <ErrorState message={getErrorMessage(servicesQuery.error)} onRetry={() => void servicesQuery.refetch()} /> : null}
      {!servicesQuery.isLoading && !servicesQuery.isError && filteredServices.length === 0 ? (
        <EmptyState icon={Building2} title="Nenhum serviço cadastrado" description="Adicione o primeiro serviço contratável." action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar serviço</Button>} />
      ) : null}
      {filteredServices.length > 0 ? <DataTable columns={columns} rows={filteredServices} rowKey={(service) => service.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar serviço' : 'Novo serviço'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="service-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar alterações' : 'Criar serviço'}</Button></>}
      >
        <form id="service-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Nome" error={errors.name?.message} {...register('name')} />
          <Textarea label="Descrição" error={errors.description?.message} {...register('description')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Fornecedor de serviço" error={errors.providerId?.message} {...register('providerId')}>
              <option value="">Sem fornecedor associado</option>
              {(providersQuery.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Select label="Categoria" error={errors.categoryId?.message} {...register('categoryId')}>
              <option value="">Sem categoria</option>
              {(categoriesQuery.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </div>
          <Input label="Preço (AOA)" type="number" min="0" error={errors.price?.message} {...register('price', { setValueAs: (v) => v === '' ? undefined : Number(v) })} />
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-4 rounded border-slate-300" {...register('isPublished')} /> Publicar serviço
          </label>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar serviço"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button><Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button></>}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação de <strong>{deleteTarget?.name}</strong>?</p>
      </Modal>
    </div>
  )
}
