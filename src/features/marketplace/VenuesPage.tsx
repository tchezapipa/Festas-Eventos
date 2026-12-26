import { useQuery } from '@tanstack/react-query'
import { Building2, MapPin, Search, Users } from 'lucide-react'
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
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Venue } from '../../types/database'

export function VenuesPage() {
  const [search, setSearch] = useState('')
  const [location, setLocation] = useState('')
  const [minimumCapacity, setMinimumCapacity] = useState('')

  const venuesQuery = useQuery({
    queryKey: ['public-venues'],
    enabled: Boolean(supabase),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venues')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(200)
      if (error) throw error
      return (data ?? []) as Venue[]
    },
  })

  const filteredVenues = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase('pt')
    const normalizedLocation = location.trim().toLocaleLowerCase('pt')
    const capacity = minimumCapacity ? Number(minimumCapacity) : 0

    return (venuesQuery.data ?? []).filter((venue) => {
      const matchesSearch = !normalizedSearch || [venue.name, venue.description]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalizedSearch))
      const matchesLocation = !normalizedLocation || [venue.province, venue.municipality, venue.neighborhood, venue.address]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalizedLocation))
      return matchesSearch && matchesLocation && venue.max_capacity >= capacity
    })
  }, [venuesQuery.data, search, location, minimumCapacity])

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Espaços"
        title="Salões e venues para eventos em Angola"
        description="Compare capacidade, localização e modality de aluguer. A disponibilidade final é validada no momento da reserva."
      />

      <Card className="mt-8 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_220px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input aria-label="Pesquisar espaços" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome do salão" className="pl-10" />
          </div>
          <Input aria-label="Localização" value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Município, bairro ou distrito" />
          <Input aria-label="Capacidade mínima" type="number" min="1" value={minimumCapacity} onChange={(event) => setMinimumCapacity(event.target.value)} placeholder="Capacidade mín." />
          <Button variant="outline" onClick={() => { setSearch(''); setLocation(''); setMinimumCapacity('') }}>Limpar</Button>
        </div>
      </Card>

      <p className="mt-5 text-sm text-slate-500 dark:text-slate-400">
        {venuesQuery.isLoading ? 'A carregar espaços…' : `${filteredVenues.length} espaço(s) publicado(s)`}
      </p>

      {venuesQuery.isLoading ? <LoadingState label="A carregar venues publicados…" /> : null}
      {venuesQuery.isError ? <ErrorState message={getErrorMessage(venuesQuery.error)} onRetry={() => void venuesQuery.refetch()} /> : null}
      {!venuesQuery.isLoading && !venuesQuery.isError && filteredVenues.length === 0 ? (
        <EmptyState icon={Building2} title="Nenhum espaço disponível" description="Ainda não há venues publicadas para estes critérios." />
      ) : null}

      <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filteredVenues.map((venue) => (
          <Link key={venue.id} to={`/saloes/${venue.slug}`} className="group">
            <Card className="h-full overflow-hidden transition duration-300 group-hover:-translate-y-1 group-hover:border-brand-200 group-hover:shadow-xl dark:group-hover:border-brand-900">
              <div className="surface-grid flex h-48 items-center justify-center bg-gradient-to-br from-slate-100 to-brand-100 dark:from-slate-900 dark:to-brand-950/50">
                <span className="grid size-20 place-items-center rounded-3xl border border-white/80 bg-white/80 text-brand-700 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-brand-300">
                  <Building2 className="size-9" />
                </span>
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-bold text-slate-950 group-hover:text-brand-700 dark:text-white">{venue.name}</h2>
                  <Badge variant="success">Publicado</Badge>
                </div>
                <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500 dark:text-slate-400">{venue.description || 'Descrição não disponível.'}</p>
                <div className="mt-5 space-y-2 text-sm text-slate-500 dark:text-slate-400">
                  <p className="flex items-center gap-2"><Users className="size-4 text-brand-500" /> Até {venue.max_capacity} pessoas</p>
                  <p className="flex items-center gap-2"><MapPin className="size-4 text-brand-500" /> {[venue.neighborhood, venue.municipality, venue.province].filter(Boolean).join(', ') || 'Localização a confirmar'}</p>
                </div>
                <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <p className="text-xs text-slate-400">A partir de</p>
                  <p className="font-black text-slate-950 dark:text-white">{formatCurrency(venue.price_full_day ?? venue.price_half_day ?? venue.price_hour)}</p>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
