import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Edit3, Plus, Search, Trash2, Users } from 'lucide-react'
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
import { ANGOLA_PROVINCES } from '../../lib/constants'
import { getErrorMessage } from '../../lib/errors'
import { formatDate } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Customer } from '../../types/database'

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do cliente.').max(180),
  email: z.union([z.email('Email inválido.'), z.literal('')]).optional(),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(180).optional(),
  province: z.string().trim().max(100).optional(),
  municipality: z.string().trim().max(100).optional(),
  neighborhood: z.string().trim().max(100).optional(),
})

type CustomerFormValues = z.infer<typeof customerSchema>

export function CustomersPage() {
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Customer | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null)

  const customersQuery = useQuery({
    queryKey: ['tenant-customers', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('customers')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Customer[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CustomerFormValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: { name: '', email: '', phone: '', company: '', province: '', municipality: '', neighborhood: '' },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: CustomerFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload = {
        tenant_id: activeTenant.id,
        name: values.name,
        email: values.email || null,
        phone: values.phone || null,
        company: values.company || null,
        province: values.province || null,
        municipality: values.municipality || null,
        neighborhood: values.neighborhood || null,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client.from('customers').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('customers').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Cliente atualizado.' : 'Cliente criado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-customers'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (customer: Customer) => {
      const { error } = await requireSupabase().from('customers').delete().eq('id', customer.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Cliente eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-customers'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ name: '', email: '', phone: '', company: '', province: '', municipality: '', neighborhood: '' })
    setModalOpen(true)
  }

  const openEdit = (customer: Customer) => {
    setEditing(customer)
    reset({
      name: customer.name,
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      company: customer.company ?? '',
      province: customer.province ?? '',
      municipality: customer.municipality ?? '',
      neighborhood: customer.neighborhood ?? '',
    })
    setModalOpen(true)
  }

  const filteredCustomers = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return customersQuery.data ?? []
    return (customersQuery.data ?? []).filter((customer) =>
      [customer.name, customer.email, customer.phone, customer.company, customer.municipality]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalized)),
    )
  }, [customersQuery.data, search])

  const columns: DataTableColumn<Customer>[] = [
    {
      key: 'name',
      header: 'Cliente',
      cell: (customer) => (
        <div>
          <p className="font-semibold text-slate-950 dark:text-white">{customer.name}</p>
          <p className="text-xs text-slate-500">{customer.company || 'Pessoa singular'}</p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contacto',
      cell: (customer) => (
        <div className="text-sm text-slate-600 dark:text-slate-300">
          <p>{customer.email || '—'}</p>
          <p className="text-xs text-slate-400">{customer.phone || '—'}</p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Localização',
      cell: (customer) => [customer.municipality, customer.province].filter(Boolean).join(', ') || '—',
    },
    { key: 'created', header: 'Criado em', cell: (customer) => formatDate(customer.created_at) },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      cell: (customer) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => openEdit(customer)} aria-label={`Editar ${customer.name}`}>
            <Edit3 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(customer)} aria-label={`Eliminar ${customer.name}`}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  if (customersQuery.isLoading) return <LoadingState label="A carregar clientes…" />
  if (customersQuery.isError) {
    return <ErrorState message={getErrorMessage(customersQuery.error)} onRetry={() => void customersQuery.refetch()} />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Relacionamento"
        title="Clientes"
        description="Base de clientes reais por organização, com contactos e localização em Angola."
        actions={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Novo cliente</Button>}
      />

      <Card className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="relative max-w-lg flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              aria-label="Pesquisar clientes"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Pesquisar nome, email, telefone ou município"
              className="pl-10"
            />
          </div>
          <Badge variant="neutral">{filteredCustomers.length} cliente(s)</Badge>
        </div>
      </Card>

      {filteredCustomers.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Nenhum cliente registado"
          description="Adicione o primeiro cliente para começar a gerir encomendas e reservas."
          action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar cliente</Button>}
        />
      ) : (
        <DataTable columns={columns} rows={filteredCustomers} rowKey={(customer) => customer.id} />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar cliente' : 'Novo cliente'}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" form="customer-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar' : 'Criar cliente'}</Button>
          </>
        }
      >
        <form id="customer-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Nome" error={errors.name?.message} {...register('name')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
            <Input label="Telefone / WhatsApp" error={errors.phone?.message} {...register('phone')} />
          </div>
          <Input label="Empresa" error={errors.company?.message} {...register('company')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Província" error={errors.province?.message} {...register('province')}>
              <option value="">Selecionar província</option>
              {ANGOLA_PROVINCES.map((province) => (
                <option key={province} value={province}>{province}</option>
              ))}
            </Select>
            <Input label="Município" error={errors.municipality?.message} {...register('municipality')} />
          </div>
          <Input label="Bairro" error={errors.neighborhood?.message} {...register('neighborhood')} />
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar cliente"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>
              Eliminar definitivamente
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação de <strong>{deleteTarget?.name}</strong>?</p>
      </Modal>
    </div>
  )
}
