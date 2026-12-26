import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTenant } from '../../contexts/TenantContext'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Select } from '../../components/ui/Select'
import { listPlans } from '../../services/billingService'
import { requireSupabase } from '../../lib/supabase'

interface SubscriptionPlan {
  id: string
  name: string
  description: string | null
  monthly_price_cents: number
}

export default function SubscriptionForm() {
  const navigate = useNavigate()
  const { planId: routePlanId } = useParams<{ planId: string }>()
  const { activeTenant } = useTenant()
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [planId, setPlanId] = useState<string>(routePlanId ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const tenantId = activeTenant?.id

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const data = await listPlans()
        setPlans(data)
        if (!routePlanId && data[0]) setPlanId(data[0].id)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load subscription plans')
      }
    }
    void fetchPlans()
  }, [routePlanId])

  const handleSubscribe = async () => {
    if (!planId) {
      setError('Select a plan first.')
      return
    }
    if (!tenantId) {
      setError('Nenhum tenant ativo.')
      return
    }
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const { error: changeError } = await requireSupabase()
        .from('subscriptions')
        .upsert(
          {
            tenant_id: tenantId,
            plan_id: planId,
            status: 'active',
            started_at: new Date().toISOString(),
            canceled_at: null,
          },
          { onConflict: 'tenant_id' },
        )

      if (changeError) throw changeError

      setSuccess('Successfully subscribed!')
      setTimeout(() => {
        navigate('/app/billing/subscriptions')
      }, 1000)
    } catch (err: any) {
      setError(err.message || 'Failed to subscribe')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Subscribe to a Plan</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-600 dark:text-slate-400 mb-4">
            Select a subscription plan and proceed with the payment process.
          </p>

          <Select
            label="Select a Plan"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
            className="w-full"
          >
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} - R${plan.monthly_price_cents / 100}.00/month
              </option>
            ))}
          </Select>

          <Button
            onClick={handleSubscribe}
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors disabled:opacity-60"
            disabled={loading || !planId}
          >
            {loading ? 'Subscribing...' : 'Subscribe'}
          </Button>

          {error && (
            <div className="mt-4 bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-md">
              <strong className="font-bold">Error:</strong> {error}
            </div>
          )}

          {success && (
            <div className="mt-4 bg-green-100 border border-green-200 text-green-700 px-4 py-3 rounded-md">
              <strong className="font-bold">Success:</strong> {success}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
