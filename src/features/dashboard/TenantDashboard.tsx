import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Bot, Building2, CalendarDays, Package, Plus, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { AiTask, Lead } from '../../types/database'

export function TenantDashboard() {
  const { activeTenant } = useTenant()

  const metricsQuery = useQuery({
    queryKey: ['tenant-dashboard-metrics', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const client = requireSupabase()
      const [products, venues, leads, tasks] = await Promise.all([
        client.from('products').select('id', { count: 'exact', head: true }),
        client.from('venues').select('id', { count: 'exact', head: true }),
        client.from('leads').select('id', { count: 'exact', head: true }),
        client.from('ai_tasks').select('id', { count: 'exact', head: true }).neq('status', 'completed'),
      ])
      const firstError = [products, venues, leads, tasks].find((result) => result.error)?.error
      if (firstError) throw firstError
      return {
        products: products.count ?? 0,
        venues: venues.count ?? 0,
        leads: leads.count ?? 0,
        openTasks: tasks.count ?? 0,
      }
    },
  })

  const recentLeadsQuery = useQuery({
    queryKey: ['tenant-recent-leads', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('leads')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5)
      if (error) throw error
      return (data ?? []) as Lead[]
    },
  })

  const tasksQuery = useQuery({
    queryKey: ['tenant-recent-tasks', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('ai_tasks')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5)
      if (error) throw error
      return (data ?? []) as AiTask[]
    },
  })

  if (!activeTenant) {
    return (
      <div className="space-y-6">
        <PageHeader title="Painel da organização" description="Crie ou selecione uma organização para aceder aos dados operacionais." />
        <EmptyState
          icon={Building2}
          title="Ainda não existe uma organização associada"
          description="Crie a sua loja ou peça ao administrador da empresa para adicionar a sua conta como colaborador."
          action={<Link to="/app/nova-organizacao"><Button><Plus className="size-4" /> Criar organização</Button></Link>}
        />
      </div>
    )
  }

  const metrics = [
    { label: 'Produtos', value: metricsQuery.data?.products, icon: Package, to: '/app/produtos' },
    { label: 'Salões', value: metricsQuery.data?.venues, icon: Building2, to: '/app/salao' },
    { label: 'Leads', value: metricsQuery.data?.leads, icon: Users, to: '/app/crm' },
    { label: 'Tarefas de IA ativas', value: metricsQuery.data?.openTasks, icon: Bot, to: '/app/ia' },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={activeTenant.name}
        title="Visão geral"
        description="Operação e crescimento da sua organização, com dados reais do ambiente configurado."
        actions={
          <>
            <Link to="/app/produtos"><Button variant="outline"><Package className="size-4" /> Novo produto</Button></Link>
            <Link to="/app/reservas"><Button><CalendarDays className="size-4" /> Reservas</Button></Link>
          </>
        }
      />

      {metricsQuery.isLoading ? <LoadingState label="A calcular indicadores…" /> : null}
      {metricsQuery.isError ? <ErrorState message={getErrorMessage(metricsQuery.error)} onRetry={() => void metricsQuery.refetch()} /> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon, to }) => (
          <Link key={label} to={to}>
            <Card className="group p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg dark:hover:border-brand-900">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
                  <p className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{value ?? '—'}</p>
                </div>
                <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700 group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950 dark:text-brand-300">
                  <Icon className="size-5" />
                </span>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.25fr_.75fr]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Leads recentes</CardTitle>
            <Link to="/app/crm" className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 hover:underline dark:text-brand-400">
              Ver CRM <ArrowRight className="size-4" />
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {recentLeadsQuery.isLoading ? <LoadingState /> : null}
            {recentLeadsQuery.isError ? <ErrorState message={getErrorMessage(recentLeadsQuery.error)} /> : null}
            {!recentLeadsQuery.isLoading && !recentLeadsQuery.isError && (recentLeadsQuery.data?.length ?? 0) === 0 ? (
              <EmptyState icon={Users} title="Ainda não existem leads" description="Os contactos reais enviados através dos seus canais aparecerão aqui." />
            ) : null}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(recentLeadsQuery.data ?? []).map((lead) => (
                <div key={lead.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{lead.name}</p>
                    <p className="truncate text-xs text-slate-400">{lead.company || lead.email || lead.phone || 'Contacto não informado'}</p>
                  </div>
                  <Badge variant={lead.status === 'qualified' || lead.status === 'won' ? 'success' : 'neutral'}>{lead.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Atividade de IA</CardTitle>
            <Link to="/app/ia" className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 hover:underline dark:text-brand-400">
              Abrir <ArrowRight className="size-4" />
            </Link>
          </CardHeader>
          <CardContent className="pt-4">
            {tasksQuery.isLoading ? <LoadingState /> : null}
            {tasksQuery.isError ? <ErrorState message={getErrorMessage(tasksQuery.error)} /> : null}
            {!tasksQuery.isLoading && !tasksQuery.isError && (tasksQuery.data?.length ?? 0) === 0 ? (
              <EmptyState icon={Bot} title="Sem tarefas registadas" description="Configure agentes autorizados para criar trabalho assíncrono." />
            ) : null}
            <div className="space-y-3">
              {(tasksQuery.data ?? []).map((task) => (
                <div key={task.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-3">
                    <Badge variant={task.status === 'failed' ? 'danger' : task.status === 'awaiting_approval' ? 'warning' : 'info'}>{task.status}</Badge>
                    <span className="text-xs text-slate-400">{formatDateTime(task.created_at)}</span>
                  </div>
                  <p className="mt-2 truncate text-xs text-slate-500">Prioridade {task.priority}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
