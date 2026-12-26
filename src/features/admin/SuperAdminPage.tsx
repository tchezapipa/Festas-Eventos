import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, CircleDollarSign, ShieldCheck, TriangleAlert, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { useAuth } from '../../contexts/AuthContext'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency, formatDate } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Subscription, Tenant } from '../../types/database'

type SubscriptionWithPlan = Subscription & { subscription_plans?: { name: string | null; monthly_price_cents: number | null } | null }

const statusVariant: Record<string, 'neutral' | 'success' | 'warning' | 'danger'> = {
  trial: 'warning',
  active: 'success',
  suspended: 'danger',
  cancelled: 'neutral',
  trialing: 'warning',
  past_due: 'danger',
  canceled: 'danger',
  unpaid: 'danger',
}

export function SuperAdminPage() {
  const { profile } = useAuth()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const isAdmin = profile?.is_platform_admin === true

  const tenantsQuery = useQuery({
    queryKey: ['platform-tenants'],
    enabled: Boolean(supabase) && isAdmin,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('tenants')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as Tenant[]
    },
  })

  const subscriptionsQuery = useQuery({
    queryKey: ['platform-subscriptions'],
    enabled: Boolean(supabase) && isAdmin,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('subscriptions')
        .select('*, subscription_plans(name, monthly_price_cents)')
      if (error) throw error
      return (data ?? []) as SubscriptionWithPlan[]
    },
  })

  const usersCountQuery = useQuery({
    queryKey: ['platform-users-count'],
    enabled: Boolean(supabase) && isAdmin,
    queryFn: async () => {
      const { count, error } = await requireSupabase()
        .from('profiles')
        .select('id', { count: 'exact', head: true })
      if (error) throw error
      return count ?? 0
    },
  })

  const paymentsQuery = useQuery({
    queryKey: ['platform-payments'],
    enabled: Boolean(supabase) && isAdmin,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('payments')
        .select('amount_cents, status, created_at')
      if (error) throw error
      return data ?? []
    },
  })

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Tenant['status'] }) => {
      const { error } = await requireSupabase()
        .from('tenants')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Estado do tenant atualizado.')
      setActionError(null)
      await queryClient.invalidateQueries({ queryKey: ['platform-tenants'] })
    },
    onError: (error) => {
      const message = getErrorMessage(error)
      setActionError(message)
      toast.error(message)
    },
  })

  const subscriptionsByTenant = useMemo(
    () => new Map((subscriptionsQuery.data ?? []).map((item) => [item.tenant_id, item])),
    [subscriptionsQuery.data],
  )

  const metrics = useMemo(() => {
    const tenants = tenantsQuery.data ?? []
    const subscriptions = subscriptionsQuery.data ?? []
    const payments = paymentsQuery.data ?? []
    const mrrCents = subscriptions
      .filter((item) => item.status === 'active')
      .reduce((total, item) => total + (item.subscription_plans?.monthly_price_cents ?? 0), 0)
    const confirmedCents = payments
      .filter((item) => item.status === 'confirmed')
      .reduce((total, item) => total + (item.amount_cents ?? 0), 0)

    return {
      tenants: tenants.length,
      suspended: tenants.filter((item) => item.status === 'suspended').length,
      activeSubscriptions: subscriptions.filter((item) => item.status === 'active').length,
      mrrCents,
      confirmedCents,
    }
  }, [tenantsQuery.data, subscriptionsQuery.data, paymentsQuery.data])

  const isLoading = tenantsQuery.isLoading || subscriptionsQuery.isLoading
  const firstError = tenantsQuery.error ?? subscriptionsQuery.error

  if (!isAdmin) {
    return (
      <EmptyState
        icon={ShieldCheck}
        title="Área restrita"
        description="Apenas Super Admins da plataforma podem abrir o painel global."
      />
    )
  }

  if (isLoading) return <LoadingState label="A carregar o painel da plataforma…" />
  if (firstError) {
    return <ErrorState message={getErrorMessage(firstError)} onRetry={() => void tenantsQuery.refetch()} />
  }

  const columns: DataTableColumn<Tenant>[] = [
    {
      key: 'name',
      header: 'Organização',
      cell: (tenant) => (
        <div>
          <p className="font-semibold text-slate-950 dark:text-white">{tenant.name}</p>
          <p className="text-xs text-slate-500">/{tenant.slug}</p>
        </div>
      ),
    },
    {
      key: 'plan',
      header: 'Plano',
      cell: (tenant) => {
        const subscription = subscriptionsByTenant.get(tenant.id)
        return subscription?.subscription_plans?.name ?? '—'
      },
    },
    {
      key: 'status',
      header: 'Estado',
      cell: (tenant) => <Badge variant={statusVariant[tenant.status] ?? 'neutral'}>{tenant.status}</Badge>,
    },
    {
      key: 'created_at',
      header: 'Criado em',
      cell: (tenant) => formatDate(tenant.created_at),
    },
    {
      key: 'actions',
      header: 'Ações',
      cell: (tenant) =>
        tenant.status === 'suspended' ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => updateStatus.mutate({ id: tenant.id, status: 'active' })}
            disabled={updateStatus.isPending}
          >
            Reativar
          </Button>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => updateStatus.mutate({ id: tenant.id, status: 'suspended' })}
            disabled={updateStatus.isPending}
          >
            Suspender
          </Button>
        ),
    },
  ]

  const cards = [
    { label: 'Tenants', value: String(metrics.tenants), icon: Building2 },
    { label: 'Utilizadores', value: String(usersCountQuery.data ?? 0), icon: Users },
    { label: 'Subscrições ativas', value: String(metrics.activeSubscriptions), icon: CircleDollarSign },
    { label: 'MRR estimado', value: formatCurrency(metrics.mrrCents / 100), icon: CircleDollarSign },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Plataforma"
        title="Painel Super Admin"
        description="Visão global de tenants, subscrições e receita confirmada. Todas as ações são registadas na auditoria."
        actions={
          metrics.suspended > 0 ? (
            <Badge variant="warning">
              <TriangleAlert className="mr-1 size-3.5" /> {metrics.suspended} suspenso(s)
            </Badge>
          ) : undefined
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <Card key={label} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
                <p className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">{value}</p>
              </div>
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <Icon className="size-5" />
              </span>
            </div>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Receita confirmada</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-black text-slate-950 dark:text-white">{formatCurrency(metrics.confirmedCents / 100)}</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">Somatório de pagamentos com estado confirmado.</p>
        </CardContent>
      </Card>

      {actionError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong className="font-bold">Erro:</strong> {actionError}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Organizações</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable columns={columns} rows={tenantsQuery.data ?? []} rowKey={(tenant) => tenant.id} emptyMessage="Ainda não existem organizações." />
        </CardContent>
      </Card>
    </div>
  )
}
