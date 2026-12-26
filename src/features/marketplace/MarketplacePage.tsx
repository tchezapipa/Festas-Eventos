import { useQuery } from '@tanstack/react-query'
import { MapPin, Package, Search, SlidersHorizontal, Store, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Category, Product } from '../../types/database'

type SortOption = 'recent' | 'price_asc' | 'price_desc' | 'name'

export function MarketplacePage() {
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [location, setLocation] = useState('')
  const [commercialModel, setCommercialModel] = useState('')
  const [maxPrice, setMaxPrice] = useState('')
  const [sort, setSort] = useState<SortOption>('recent')
  const [mobileFilters, setMobileFilters] = useState(false)

  const productsQuery = useQuery({
    queryKey: ['public-products'],
    enabled: Boolean(supabase),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('products')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(200)
      if (error) throw error
      return (data ?? []) as Product[]
    },
  })

  const categoriesQuery = useQuery({
    queryKey: ['public-categories'],
    enabled: Boolean(supabase),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('categories')
        .select('*')
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return (data ?? []) as Category[]
    },
  })

  const filteredProducts = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('pt')
    const normalizedLocation = location.trim().toLocaleLowerCase('pt')
    const maximum = maxPrice ? Number(maxPrice) : null

    const result = (productsQuery.data ?? []).filter((product) => {
      const price = product.commercial_model === 'rental' ? product.rental_price_per_day : product.sale_price
      const matchesSearch = !normalizedSearch || [product.name, product.description, product.sku]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalizedSearch))
      const matchesCategory = !categoryId || product.category_id === categoryId
      const matchesLocation = !normalizedLocation || [product.province, product.municipality, product.neighborhood]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalizedLocation))
      const matchesModel = !commercialModel || product.commercial_model === commercialModel
      const matchesPrice = maximum === null || (price !== null && price <= maximum)
      return matchesSearch && matchesCategory && matchesLocation && matchesModel && matchesPrice
    })

    return [...result].sort((first, second) => {
      if (sort === 'name') return first.name.localeCompare(second.name, 'pt')
      if (sort === 'price_asc') {
        return (first.sale_price ?? first.rental_price_per_day ?? Infinity) - (second.sale_price ?? second.rental_price_per_day ?? Infinity)
      }
      if (sort === 'price_desc') {
        return (second.sale_price ?? second.rental_price_per_day ?? -Infinity) - (first.sale_price ?? first.rental_price_per_day ?? -Infinity)
      }
      return new Date(second.created_at).getTime() - new Date(first.created_at).getTime()
    })
  }, [productsQuery.data, search, categoryId, location, commercialModel, maxPrice, sort])

  const filters = (
    <div className="space-y-4">
      <Input label="Localização" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Luanda, Talatona…" />
      <Select label="Categoria" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
        <option value="">Todas as categorias</option>
        {(categoriesQuery.data ?? []).map((category) => (
          <option key={category.id} value={category.id}>{category.name}</option>
        ))}
      </Select>
      <Select label="Modelo comercial" value={commercialModel} onChange={(event) => setCommercialModel(event.target.value)}>
        <option value="">Venda e aluguer</option>
        <option value="sale">Venda</option>
        <option value="rental">Aluguer</option>
      </Select>
      <Input label="Preço máximo (AOA)" type="number" min="0" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} placeholder="Sem limite" />
      {search || categoryId || location || commercialModel || maxPrice ? (
        <Button
          type="button"
          variant="ghost"
          className="w-full"
          onClick={() => {
            setSearch('')
            setCategoryId('')
            setLocation('')
            setCommercialModel('')
            setMaxPrice('')
          }}
        >
          <X className="size-4" /> Limpar filtros
        </Button>
      ) : null}
    </div>
  )

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Marketplace"
        title="Encontre materiais e equipamento para o seu evento"
        description="Os resultados incluem apenas anúncios publicados por fornecedores com operação ativa."
      />

      <div className="mt-8 flex flex-col gap-6 lg:flex-row">
        <aside className="hidden w-64 shrink-0 lg:block">
          <Card className="sticky top-24 p-5">
            <div className="mb-5 flex items-center gap-2 font-bold">
              <SlidersHorizontal className="size-4" /> Filtros
            </div>
            {filters}
          </Card>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input
                aria-label="Pesquisar produtos"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Pesquisar nome, descrição ou SKU"
                className="pl-10"
              />
            </div>
            <Select aria-label="Ordenar" value={sort} onChange={(event) => setSort(event.target.value as SortOption)} className="sm:w-56">
              <option value="recent">Mais recentes</option>
              <option value="price_asc">Menor preço</option>
              <option value="price_desc">Maior preço</option>
              <option value="name">Nome</option>
            </Select>
            <Button variant="outline" className="lg:hidden" onClick={() => setMobileFilters((value) => !value)}>
              <SlidersHorizontal className="size-4" /> Filtros
            </Button>
          </div>

          {mobileFilters ? <Card className="mt-4 p-5 lg:hidden">{filters}</Card> : null}

          <div className="mt-5 flex items-center justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {productsQuery.isLoading ? 'A carregar catálogo…' : `${filteredProducts.length} resultado(s)`}
            </p>
          </div>

          {productsQuery.isLoading ? <LoadingState label="A carregar o catálogo real…" /> : null}
          {productsQuery.isError ? <ErrorState message={getErrorMessage(productsQuery.error)} onRetry={() => void productsQuery.refetch()} /> : null}
          {!productsQuery.isLoading && !productsQuery.isError && filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title="Nenhum anúncio corresponde aos filtros"
              description="Ainda não existem produtos publicados que satisfaçam esta pesquisa, ou ajuste os critérios."
            />
          ) : null}

          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProducts.map((product) => {
              const price = product.commercial_model === 'rental' ? product.rental_price_per_day : product.sale_price
              return (
                <Link key={product.id} to={`/marketplace/${product.slug}`} className="group">
                  <Card className="h-full overflow-hidden transition duration-300 group-hover:-translate-y-1 group-hover:border-brand-200 group-hover:shadow-xl dark:group-hover:border-brand-900">
                    <div className="surface-grid flex h-44 items-center justify-center bg-gradient-to-br from-brand-50 to-amber-50 dark:from-slate-900 dark:to-slate-950">
                      <span className="grid size-16 place-items-center rounded-3xl border border-white/80 bg-white/80 text-brand-600 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-brand-400">
                        <Package className="size-8" />
                      </span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">SKU {product.sku}</p>
                          <h2 className="mt-1 truncate font-bold text-slate-950 group-hover:text-brand-700 dark:text-white">{product.name}</h2>
                        </div>
                        <Badge variant={product.commercial_model === 'rental' ? 'info' : 'brand'}>
                          {product.commercial_model === 'rental' ? 'Aluguer' : 'Venda'}
                        </Badge>
                      </div>
                      <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500 dark:text-slate-400">
                        {product.description || 'Descrição não disponível.'}
                      </p>
                      <div className="mt-5 flex items-end justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                        <div>
                          <p className="text-xs text-slate-400">{product.commercial_model === 'rental' ? 'por dia' : 'preço'}</p>
                          <p className="font-black text-slate-950 dark:text-white">{formatCurrency(price)}</p>
                        </div>
                        {(product.municipality || product.province) ? (
                          <span className="inline-flex max-w-32 items-center gap-1 truncate text-xs text-slate-500">
                            <MapPin className="size-3.5 shrink-0" /> {product.municipality ?? product.province}
                          </span>
                        ) : <Store className="size-4 text-slate-300" />}
                      </div>
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
