import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, MapPin, Package, Truck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { LeadRequestCard } from '../../components/marketplace/LeadRequestCard'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Product } from '../../types/database'

export function ProductDetailsPage() {
  const { slug } = useParams<{ slug: string }>()

  const productQuery = useQuery({
    queryKey: ['public-product', slug],
    enabled: Boolean(supabase && slug),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('products')
        .select('*')
        .eq('slug', slug!)
        .eq('is_published', true)
        .maybeSingle()
      if (error) throw error
      return data as Product | null
    },
  })

  if (productQuery.isLoading) return <LoadingState label="A carregar o anúncio…" />
  if (productQuery.isError) return <ErrorState message={getErrorMessage(productQuery.error)} onRetry={() => void productQuery.refetch()} />
  if (!productQuery.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState icon={Package} title="Anúncio indisponível" description="O produto não existe ou deixou de estar publicado." action={<Link to="/marketplace"><Button><ArrowLeft className="size-4" /> Voltar ao marketplace</Button></Link>} />
      </div>
    )
  }

  const product = productQuery.data
  const price = product.commercial_model === 'rental' ? product.rental_price_per_day : product.sale_price

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/marketplace" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-brand-700 dark:text-slate-400">
        <ArrowLeft className="size-4" /> Voltar ao marketplace
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
        <div>
          <Card className="overflow-hidden">
            <div className="surface-grid flex min-h-80 items-center justify-center bg-gradient-to-br from-brand-50 to-amber-50 dark:from-slate-900 dark:to-slate-950">
              <span className="grid size-24 place-items-center rounded-4xl border border-white/80 bg-white/80 text-brand-600 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-brand-400">
                <Package className="size-12" />
              </span>
            </div>
            <CardContent className="p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">SKU {product.sku}</p>
                  <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{product.name}</h1>
                </div>
                <Badge variant={product.commercial_model === 'rental' ? 'info' : 'brand'}>
                  {product.commercial_model === 'rental' ? 'Aluguer temporário' : 'Venda definitiva'}
                </Badge>
              </div>
              <p className="mt-6 whitespace-pre-line text-base leading-8 text-slate-600 dark:text-slate-300">{product.description || 'O fornecedor ainda não adicionou uma descrição detalhada.'}</p>

              <div className="mt-8 grid gap-4 border-y border-slate-100 py-6 dark:border-slate-800 sm:grid-cols-3">
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-400">Stock</p>
                  <p className="mt-1 font-bold text-slate-950 dark:text-white">{product.stock_quantity} unidade(s)</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-400">Entrega</p>
                  <p className="mt-1 font-bold text-slate-950 dark:text-white">{product.allows_delivery ? 'Disponível' : 'Não disponível'}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-slate-400">Levantamento</p>
                  <p className="mt-1 font-bold text-slate-950 dark:text-white">{product.allows_pickup ? 'Disponível' : 'Não disponível'}</p>
                </div>
              </div>

              {product.commercial_model === 'rental' ? (
                <div className="mt-6 rounded-2xl bg-blue-50 p-5 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-200">
                  <strong>Caução:</strong> {formatCurrency(product.deposit_amount)}. A caução apenas é registada após validação da reserva e do pagamento aplicável.
                </div>
              ) : null}

              <p className="mt-6 flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <MapPin className="size-4 text-brand-500" />
                {[product.neighborhood, product.municipality, product.province].filter(Boolean).join(', ') || 'Localização disponível após contacto'}
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <p className="text-sm text-slate-500 dark:text-slate-400">{product.commercial_model === 'rental' ? 'Preço por dia' : 'Preço de venda'}</p>
            <p className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{formatCurrency(price)}</p>
            <div className="mt-5 flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-900 dark:text-slate-400">
              <Truck className="mt-0.5 size-4 shrink-0" />
              Confirme disponibilidade, prazo e custo final diretamente com o fornecedor antes de pagar.
            </div>
          </Card>
          <LeadRequestCard tenantId={product.tenant_id} interest={`Orçamento para o produto ${product.name} (${product.sku})`} />
        </div>
      </div>
    </div>
  )
}
