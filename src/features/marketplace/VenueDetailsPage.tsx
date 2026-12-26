import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Building2, CalendarCheck2, MapPin, Users } from 'lucide-react'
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
import type { Venue } from '../../types/database'

export function VenueDetailsPage() {
  const { slug } = useParams<{ slug: string }>()

  const venueQuery = useQuery({
    queryKey: ['public-venue', slug],
    enabled: Boolean(supabase && slug),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venues')
        .select('*')
        .eq('slug', slug!)
        .eq('is_published', true)
        .maybeSingle()
      if (error) throw error
      return data as Venue | null
    },
  })

  if (venueQuery.isLoading) return <LoadingState label="A carregar o espaço…" />
  if (venueQuery.isError) return <ErrorState message={getErrorMessage(venueQuery.error)} onRetry={() => void venueQuery.refetch()} />
  if (!venueQuery.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState icon={Building2} title="Espaço indisponível" description="O salão não existe ou deixou de estar publicado." action={<Link to="/saloes"><Button><ArrowLeft className="size-4" /> Ver outros salões</Button></Link>} />
      </div>
    )
  }

  const venue = venueQuery.data

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <Link to="/saloes" className="inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-brand-700 dark:text-slate-400">
        <ArrowLeft className="size-4" /> Voltar aos salões
      </Link>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
        <Card className="overflow-hidden">
          <div className="surface-grid flex min-h-80 items-center justify-center bg-gradient-to-br from-slate-100 to-brand-100 dark:from-slate-900 dark:to-brand-950/50">
            <span className="grid size-24 place-items-center rounded-4xl border border-white/80 bg-white/80 text-brand-700 shadow-sm dark:border-slate-800 dark:bg-slate-900/80 dark:text-brand-300">
              <Building2 className="size-12" />
            </span>
          </div>
          <CardContent className="p-6 sm:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">Espaço para eventos</p>
                <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{venue.name}</h1>
              </div>
              <Badge variant="success">Disponível para consulta</Badge>
            </div>
            <p className="mt-6 whitespace-pre-line text-base leading-8 text-slate-600 dark:text-slate-300">{venue.description || 'O fornecedor ainda não adicionou uma descrição detalhada.'}</p>

            <div className="mt-8 grid gap-4 border-y border-slate-100 py-6 dark:border-slate-800 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <Users className="mt-0.5 size-5 text-brand-500" />
                <div><p className="text-xs uppercase tracking-wider text-slate-400">Capacidade</p><p className="mt-1 font-bold text-slate-950 dark:text-white">Até {venue.max_capacity} pessoas</p></div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-5 text-brand-500" />
                <div><p className="text-xs uppercase tracking-wider text-slate-400">Localização</p><p className="mt-1 font-bold text-slate-950 dark:text-white">{[venue.neighborhood, venue.municipality, venue.province].filter(Boolean).join(', ') || 'A confirmar'}</p></div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl bg-amber-50 p-5 text-sm leading-6 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <strong>Importante:</strong> a pré-reserva fica pendente até confirmação de disponibilidade, preço final, contrato e sinal pelo fornecedor.
            </div>
          </CardContent>
        </Card>

        <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-6">
            <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">Modalidades de aluguer</p>
            <div className="mt-4 space-y-3">
              {[
                ['Por hora', venue.price_hour],
                ['Meio-dia', venue.price_half_day],
                ['Dia completo', venue.price_full_day],
              ].map(([label, price]) => (
                <div key={String(label)} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-slate-900">
                  <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">{label}</span>
                  <span className="font-black text-slate-950 dark:text-white">{formatCurrency(Number(price ?? 0) || null)}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex items-start gap-2 text-xs leading-5 text-slate-400">
              <CalendarCheck2 className="mt-0.5 size-4 shrink-0" /> Preços não incluem sinal, caução ou serviços adicionais.
            </div>
          </Card>
          <LeadRequestCard tenantId={venue.tenant_id} interest={`Pedido de informação e disponibilidade para ${venue.name}`} />
        </div>
      </div>
    </div>
  )
}
