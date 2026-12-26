import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Image, Plus, Search, Trash2, Edit3 } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { ProductImage } from '../../types/database'

const imageSchema = z.object({
  storagePath: z.string().min(1, 'Indique o caminho do ficheiro.').max(500),
  url: z.string().url('URL inválida.').optional().or(z.literal('')),
  isCover: z.boolean(),
})

type ImageFormValues = z.infer<typeof imageSchema>

export function ProductImagesManager() {
  const { productId } = useParams<{ productId: string }>()
  const { activeTenant } = useTenant()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<ProductImage | null>(null)
  const [modalOpen, setModalOpen] = useState(false)

  const imagesQuery = useQuery({
    queryKey: ['product-images', productId],
    enabled: Boolean(supabase && productId),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('product_images')
        .select('*')
        .eq('product_id', productId!)
        .order('is_cover', { ascending: false })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as ProductImage[]
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ImageFormValues>({
    resolver: zodResolver(imageSchema),
    defaultValues: { storagePath: '', url: '', isCover: false },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: ImageFormValues) => {
      const payload = {
        product_id: productId!,
        storage_path: values.storagePath,
        url: values.url || null,
        is_cover: values.isCover,
      }
      const client = requireSupabase()
      if (editing) {
        const { error } = await client
          .from('product_images')
          .update(payload)
          .eq('id', editing.id)
        if (error) throw error
      } else {
        const { error } = await client.from('product_images').insert(payload)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Imagem atualizada.' : 'Imagem adicionada.')
      setModalOpen(false)
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: ['product-images', productId] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const deleteMutation = useMutation({
    mutationFn: async (image: ProductImage) => {
      const { error } = await requireSupabase()
        .from('product_images')
        .delete()
        .eq('id', image.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Imagem eliminada.')
      await queryClient.invalidateQueries({ queryKey: ['product-images', productId] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    reset({ storagePath: '', url: '', isCover: false })
    setModalOpen(true)
  }

  const openEdit = (image: ProductImage) => {
    setEditing(image)
    reset({
      storagePath: image.storage_path,
      url: image.url ?? '',
      isCover: image.is_cover,
    })
    setModalOpen(true)
  }

  const images = imagesQuery.data ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Galeria do produto"
        title="Imagens e vídeos"
        description="Gerencie a galeria visual do produto. A imagem de capa é exibida primeiro na página pública."
      />

      <div className="grid gap-4 md:grid-cols-4">
        {images.length === 0 ? (
          <EmptyState
            icon={Image}
            title="Sem imagens cadastradas"
            description="Adicione pelo menos uma fotografia de capa para o produto."
            action={
              <Button onClick={openCreate} disabled={!activeTenant || imagesQuery.isLoading}>
                <Plus className="size-4" /> Adicionar imagem
              </Button>
            }
          />
        ) : null}
        {images.map((image) => (
          <Card key={image.id} className="relative group overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="aspect-square overflow-hidden">
              {image.url ? (
                <img
                  src={image.url}
                  alt={image.storage_path}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
                  <Image className="size-12" />
                </div>
              )}
              {image.is_cover && (
                <span className="absolute top-2 left-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-bold text-white shadow-sm">
                  Capa
                </span>
              )}
            </div>
            <div className="p-3">
              <p className="text-xs font-medium text-slate-900 truncate dark:text-white">{image.storage_path}</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{image.url || 'Sem URL pública'}</p>
              <div className="mt-3 flex justify-end gap-1">
                <Button variant="ghost" size="icon" onClick={() => openEdit(image)} aria-label={`Editar ${image.storage_path}`}>
                  <Edit3 className="size-4" />
                </Button>
                <Button variant="ghost" size="icon" className="text-red-600" onClick={() => deleteMutation.mutate(image)} aria-label={`Eliminar ${image.storage_path}`}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-4">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <Input
          aria-label="Pesquisar imagens"
          placeholder="Pesquisar por caminho ou descrição"
          className="pl-10"
          disabled={imagesQuery.isLoading}
        />
      </Card>

      {imagesQuery.isLoading ? <LoadingState label="A carregar imagens…" /> : null}
      {imagesQuery.isError ? <ErrorState message={getErrorMessage(imagesQuery.error)} onRetry={() => void imagesQuery.refetch()} /> : null}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar imagem' : 'Nova imagem'}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button><Button type="submit" form="image-form" loading={isSubmitting || saveMutation.isPending}>{editing ? 'Guardar' : 'Adicionar imagem'}</Button></>}
      >
        <form id="image-form" className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Caminho no Storage" error={errors.storagePath?.message} {...register('storagePath')} />
          <Input label="URL pública (opcional)" type="url" error={errors.url?.message} {...register('url')} placeholder="https://..." />
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" className="size-4 rounded border-slate-300" {...register('isCover')} /> Definir como capa
          </label>
        </form>
      </Modal>
    </div>
  )
}
