import { Calendar, Clock, Link as LinkIcon, MapPin, Users } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent } from '../../components/ui/Card'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { formatDateTime } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { VenueAvailability } from '../../types/database'

export function VenueAvailabilityCalendar({ venueId }: { venueId: string }) {
  const availabilityQuery = useQuery({
    queryKey: ['venue-availability', venueId],
    enabled: Boolean(supabase && venueId),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('venue_availability')
        .select('*')
        .eq('venue_id', venueId)
        .order('start_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as VenueAvailability[]
    },
  })

  const items = availabilityQuery.data ?? []

  const columns: DataTableColumn<VenueAvailability>[] = [
    {
      key: 'period',
      header: 'Período',
      cell: (item: VenueAvailability) => (
        <div>
          <p className="font-bold text-slate-900 dark:text-white">{formatDateTime(item.start_at)}</p>
          <p className="mt-0.5 text-xs text-slate-400">até {formatDateTime(item.end_at)}</p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      cell: (item: VenueAvailability) => <Badge variant={item.is_blocked ? 'danger' : 'success'}>{item.is_blocked ? 'Bloqueado' : 'Disponível'}</Badge>,
    },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      cell: () => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" size="icon" className="text-blue-600" aria-label="Editar disponibilidade">
            <LinkIcon className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Disponibilidade do salão"
        title="Calendário de disponibilidade"
        description="Bloqueie datas ou defina períodos disponíveis. Reservas ativas impedem sobreposição automática."
        actions={<Button><Calendar className="size-4" /> Ver reservas</Button>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-400">Próximos períodos</p>
          <div className="mt-3 space-y-3">
            {items.length === 0 ? (
              <EmptyState icon={Calendar} title="Sem disponibilidade definida" description="Adicione períodos de disponibilidade para este salão." />
            ) : null}
            {items.slice(0, 6).map((item: VenueAvailability) => (
              <div key={item.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{formatDateTime(item.start_at)}</p>
                    <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(item.end_at)}</p>
                  </div>
                  <Badge variant={item.is_blocked ? 'danger' : 'success'}>{item.is_blocked ? 'Bloqueado' : 'Disponível'}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-400">Capacidade e horário</p>
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-3">
              <Users className="size-4 text-brand-500" />
              <span className="text-sm text-slate-600 dark:text-slate-300">Capacidade máxima</span>
            </div>
            <div className="flex items-center gap-3">
              <MapPin className="size-4 text-brand-500" />
              <span className="text-sm text-slate-600 dark:text-slate-300">Localização definida</span>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <p className="text-xs font-semibold text-slate-400">Bloqueio rápido</p>
          <div className="mt-3 space-y-2">
            <Button variant="outline" className="w-full" disabled={availabilityQuery.isLoading}>
              <Calendar className="size-4" /> Bloquear data
            </Button>
            <Button variant="outline" className="w-full" disabled={availabilityQuery.isLoading}>
              <Clock className="size-4" /> Definir horário
            </Button>
          </div>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <DataTable columns={columns} rows={items} rowKey={(item: VenueAvailability) => item.id} emptyMessage="Sem períodos cadastrados." />
        </CardContent>
      </Card>

      {availabilityQuery.isLoading ? <LoadingState label="A carregar disponibilidade…" /> : null}
      {availabilityQuery.isError && <ErrorState message="Não foi possível carregar a disponibilidade." onRetry={() => void availabilityQuery.refetch()} />}
    </div>
  )
}
