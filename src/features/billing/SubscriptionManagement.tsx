import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTenant } from '../../contexts/TenantContext'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { LoadingState } from '../../components/ui/LoadingState'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Subscription, SubscriptionPlan } from '../../types/database'
import { listPlans, changePlan } from '../../services/billingService'

const statusVariant: Record<string, 'neutral' | 'success' | 'warning' | 'danger'> = {
  trialing: 'warning',
  active: 'success',
  past_due: 'danger',
  canceled: 'danger',
  unpaid: 'danger',
}

export default function SubscriptionManagement() {
  const navigate = useNavigate()
  const { activeTenant } = useTenant()
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [subscription, setSubscription] = useState<Subscription | null>(null)

  const tenantId = activeTenant?.id

  const fetchPlans = async () => {
    try {
      setLoading(true)
      const data = await listPlans()
      setPlans(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscription plans')
    } finally {
      setLoading(false)
    }
  }

  const fetchSubscription = async () => {
    if (!supabase || !tenantId) return
    try {
      const { data, error: fetchError } = await requireSupabase()
        .from('subscriptions')
        .select('*, subscription_plans(*)')
        .eq('tenant_id', tenantId)
        .maybeSingle()
      if (fetchError) throw fetchError
      setSubscription((data ?? null) as Subscription | null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load subscription')
    }
  }

  useEffect(() => {
    fetchPlans()
    void fetchSubscription()
  }, [tenantId])

  const handleSubscribe = async (planId: string) => {
    if (!tenantId) {
      setError('Nenhum tenant ativo.')
      return
    }
    try {
      await changePlan(tenantId, planId)
      await fetchSubscription()
      navigate('/app/billing/subscriptions')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to subscribe')
    }
  }

  if (loading) {
    return <LoadingState label="A carregar planos e subscrição…" />
  }

  if (error) {
    return (
      <div className="p-6">
        <div className="bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-md">
          <strong className="font-bold">Error:</strong> {error}
        </div>
      </div>
    )
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white">Subscription Management</h1>
        <Button
          onClick={() => navigate('/app/billing/subscriptions/nova')}
          className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
        >
          Create New Subscription
        </Button>
      </div>

      {subscription && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Current Subscription</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm text-slate-500 dark:text-slate-400">Plan</p>
                <p className="font-semibold text-slate-950 dark:text-white">
                  {subscription.subscription_plans?.name ?? 'Unknown plan'}
                </p>
              </div>
              <Badge variant={statusVariant[subscription.status] ?? 'neutral'}>
                {subscription.status}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {plans.length === 0 ? (
        <div className="mt-8 text-center text-slate-500 dark:text-slate-400">
          No subscription plans found.
          <Button
            onClick={() => navigate('/app/billing/subscriptions/nova')}
            className="inline-block bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700"
          >
            Create First Plan
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-shadow dark:bg-slate-950 dark:border-slate-800">
              <Card>
                <CardHeader>
                  <CardTitle>{plan.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{plan.description ?? ''}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Price: R${plan.monthly_price_cents / 100}.00/month
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                    <span className="mr-2">Max Users: {plan.max_users}</span>
                    <span className="mr-2">Max Products: {plan.max_products}</span>
                    <span className="mr-2">Max Reservations: {plan.max_reservations}</span>
                    <span className="mr-2">Max AI Agents: {plan.max_ai_agents}</span>
                    <span className="mr-2">Max Campaigns: {plan.max_campaigns}</span>
                  </p>
                  <Button
                    onClick={() => handleSubscribe(plan.id)}
                    className="mt-2 w-full bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
                  >
                    Subscribe
                  </Button>
                </CardContent>
              </Card>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
