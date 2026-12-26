import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Edit3, Images, Package, Plus, Search, Trash2 } from 'lucide-react'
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
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency } from '../../lib/format'
import { slugify } from '../../lib/slug'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Category, Product } from '../../types/database'

const productSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome do produto.').max(180),
  sku: z.string().trim().min(2, 'Indique o SKU.').max(80).transform((value) => value.toUpperCase()),
  description: z.string().trim().max(3000).optional(),
  categoryId: z.string().optional(),
  commercialModel: z.enum(['sale', 'rental']),
  salePrice: z.number().nonnegative().optional(),
  rentalPrice: z.number().nonnegative().optional(),
  depositAmount: z.number().nonnegative().optional(),
  stockQuantity: z.number().int().nonnegative(),
  province: z.string().trim().max(100).optional(),
  municipality: z.string().trim().max(100).optional(),
  neighborhood: z.string().trim().max(100).optional(),
  allowsDelivery: z.boolean(),
  allowsPickup: z.boolean(),
  isPublished: z.boolean(),
}).superRefine((values, context) => {
  if (values.commercialModel === 'sale' && (values.salePrice === undefined || values.salePrice <= 0)) {
    context.addIssue({ code: 'custom', path: ['salePrice'], message: 'Defina o preço de venda.' })
  }
  if (values.commercialModel === 'rental' && (values.rentalPrice === undefined || values.rentalPrice <= 0)) {
    context.addIssue({ code: 'custom', path: ['rentalPrice'], message: 'Defina o preço diário de aluguer.' })
  }
})

type ProductFormValues = z.infer<typeof productSchema>
type ProductPayload = {
  tenant_id: string
  name: string
  slug: string
  sku: string
  description: string | null
  category_id: string | null
  commercial_model: 'sale' | 'rental'
  sale_price: number | null
  rental_price_per_day: number | null
  deposit_amount: number | null
  stock_quantity: number
  is_published: boolean
  allows_delivery: boolean
  allows_pickup: boolean
  province: string | null
  municipality: string | null
  neighborhood: string | null
}

export function ProductsPage() {
  const { activeTenant } = useTenant()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)

  const productsQuery = useQuery({
    queryKey: ['tenant-products', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('products')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Product[]
    },
  })

  const categoriesQuery = useQuery({
    queryKey: ['tenant-categories', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('categories')
        .select('*')
        .or(`tenant_id.is.null,tenant_id.eq.${activeTenant!.id}`)
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return (data ?? []) as Category[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: '',
      sku: '',
      description: '',
      categoryId: '',
      commercialModel: 'sale',
      salePrice: undefined,
      rentalPrice: undefined,
      depositAmount: undefined,
      stockQuantity: 0,
      province: '',
      municipality: '',
      neighborhood: '',
      allowsDelivery: true,
      allowsPickup: true,
      isPublished: false,
    },
  })

  const commercialModel = watch('commercialModel')

  const saveMutation = useMutation({
    mutationFn: async (values: ProductFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const payload: ProductPayload = {
        tenant_id: activeTenant.id,
        name: values.name,
        slug: slugify(values.name),
        sku: values.sku,
        description: values.description || null,
        category_id: values.categoryId || null,
        commercial_model: values.commercialModel,
        sale_price: values.commercialModel === 'sale' ? values.salePrice ?? null : null,
        rental_price_per_day: values.commercialModel === 'rental' ? values.rentalPrice ?? null : null,
        deposit_amount: values.commercialModel === 'rental' ? values.depositAmount ?? null : null,
        stock_quantity: values.stockQuantity,
        is_published: values.isPublished,
        allows_delivery: values.allowsDelivery,
        allows_pickup: values.allowsPickup,
        province: values.province || null,
        municipality: values.municipality || null,
        neighborhood: values.neighborhood || null,
      }

      if (editing) {
        const { error } = await requireSupabase().from('products').update(payload).eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await requireSupabase().from('products').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Produto atualizado.' : 'Produto criado.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-products'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (product: Product) => {
      const { error } = await requireSupabase().from('products').delete().eq('id', product.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Produto eliminado.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-products'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({
      name: '', sku: '', description: '', categoryId: '', commercialModel: 'sale', salePrice: undefined,
      rentalPrice: undefined, depositAmount: undefined, stockQuantity: 0, province: '', municipality: '',
      neighborhood: '', allowsDelivery: true, allowsPickup: true, isPublished: false,
    })
    setModalOpen(true)
  }

  const openEdit = (product: Product) => {
    setEditing(product)
    reset({
      name: product.name,
      sku: product.sku,
      description: product.description ?? '',
      categoryId: product.category_id ?? '',
      commercialModel: product.commercial_model,
      salePrice: product.sale_price ?? undefined,
      rentalPrice: product.rental_price_per_day ?? undefined,
      depositAmount: product.deposit_amount ?? undefined,
      stockQuantity: product.stock_quantity,
      province: product.province ?? '',
      municipality: product.municipality ?? '',
      neighborhood: product.neighborhood ?? '',
      allowsDelivery: product.allows_delivery,
      allowsPickup: product.allows_pickup,
      isPublished: product.is_published,
    })
    setModalOpen(true)
  }

  const filteredProducts = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    if (!normalized) return productsQuery.data ?? []
    return (productsQuery.data ?? []).filter((product) =>
      [product.name, product.sku, product.description].some((value) => value?.toLocaleLowerCase('pt').includes(normalized)),
    )
  }, [productsQuery.data, search])

  const columns: DataTableColumn<Product>[] = [
    {
      key: 'name',
      header: 'Produto',
      cell: (product) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{product.name}</p>
          <p className="mt-0.5 text-xs text-slate-400">SKU {product.sku}</p>
        </div>
      ),
    },
    {
      key: 'model',
      header: 'Modelo',
      cell: (product) => (
        <Badge variant={product.commercial_model === 'rental' ? 'info' : 'brand'}>
          {product.commercial_model === 'rental' ? 'Aluguer' : 'Venda'}
        </Badge>
      ),
    },
    {
      key: 'price',
      header: 'Preço',
      cell: (product) => formatCurrency(product.commercial_model === 'rental' ? product.rental_price_per_day : product.sale_price),
    },
    { key: 'stock', header: 'Stock', cell: (product) => `${product.stock_quantity}` },
    {
      key: 'status',
      header: 'Estado',
      cell: (product) => <Badge variant={product.is_published ? 'success' : 'warning'}>{product.is_published ? 'Publicado' : 'Rascunho'}</Badge>,
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      cell: (product) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" onClick={() => navigate(`/app/produtos/${product.id}/imagens`)} aria-label={`Imagens de ${product.name}`}>
            <Images className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={() => openEdit(product)} aria-label={`Editar ${product.name}`}>
            <Edit3 className="size-4" />
          </Button>
          <Button variant="ghost" size="icon" className="text-red-600" onClick={() => setDeleteTarget(product)} aria-label={`Eliminar ${product.name}`}>
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catálogo"
        title="Produtos e materiais"
        description="Faça gestão de venda e aluguer, stock, localização e publicação de cada anúncio."
        actions={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Novo produto</Button>}
      />

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Pesquisar produtos" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar nome ou SKU" className="pl-10" />
        </div>
      </Card>

      {productsQuery.isLoading ? <LoadingState label="A carregar o catálogo…" /> : null}
      {productsQuery.isError ? <ErrorState message={getErrorMessage(productsQuery.error)} onRetry={() => void productsQuery.refetch()} /> : null}
      {!productsQuery.isLoading && !productsQuery.isError && filteredProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Nenhum produto cadastrado"
          description="Crie o primeiro produto com preço, stock, localização e condições de entrega ou levantamento."
          action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar produto</Button>}
        />
      ) : null}
      {filteredProducts.length > 0 ? <DataTable columns={columns} rows={filteredProducts} rowKey={(product) => product.id} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar produto' : 'Novo produto'}
        description="Os dados ficam isolados na organização selecionada."
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" form="product-form" loading={isSubmitting || saveMutation.isPending}>
              {editing ? 'Guardar alterações' : 'Criar produto'}
            </Button>
          </>
        }
      >
        <form id="product-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Nome" error={errors.name?.message} {...register('name')} />
            <Input label="SKU" error={errors.sku?.message} {...register('sku')} />
          </div>
          <Textarea label="Descrição" error={errors.description?.message} {...register('description')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Categoria" error={errors.categoryId?.message} {...register('categoryId')}>
              <option value="">Sem categoria</option>
              {(categoriesQuery.data ?? []).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </Select>
            <Select label="Modelo comercial" error={errors.commercialModel?.message} {...register('commercialModel')}>
              <option value="sale">Venda definitiva</option>
              <option value="rental">Aluguer temporário</option>
            </Select>
          </div>

          {commercialModel === 'sale' ? (
            <Input label="Preço de venda (AOA)" type="number" min="0" step="0.01" error={errors.salePrice?.message} {...register('salePrice', { setValueAs: (value) => value === '' ? undefined : Number(value) })} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Preço por dia (AOA)" type="number" min="0" step="0.01" error={errors.rentalPrice?.message} {...register('rentalPrice', { setValueAs: (value) => value === '' ? undefined : Number(value) })} />
              <Input label="Caução (AOA)" type="number" min="0" step="0.01" error={errors.depositAmount?.message} {...register('depositAmount', { setValueAs: (value) => value === '' ? undefined : Number(value) })} />
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Stock disponível" type="number" min="0" error={errors.stockQuantity?.message} {...register('stockQuantity', { setValueAs: (value) => Number(value) })} />
            <Input label="Província" error={errors.province?.message} {...register('province')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Município" error={errors.municipality?.message} {...register('municipality')} />
            <Input label="Bairro" error={errors.neighborhood?.message} {...register('neighborhood')} />
          </div>

          <fieldset className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
            <legend className="px-1 text-sm font-bold">Opções de entrega</legend>
            <div className="mt-2 flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 rounded border-slate-300" {...register('allowsDelivery')} /> Entrega</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 rounded border-slate-300" {...register('allowsPickup')} /> Levantamento</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 rounded border-slate-300" {...register('isPublished')} /> Publicar anúncio</label>
            </div>
          </fieldset>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar produto"
        description="Esta operação só deve ser usada quando não existem reservas ou histórico associado."
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>Eliminar definitivamente</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">Confirmar a eliminação de <strong>{deleteTarget?.name}</strong>?</p>
      </Modal>
    </div>
  )
}
