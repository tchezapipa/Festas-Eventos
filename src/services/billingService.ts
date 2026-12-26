import { requireSupabase } from '../lib/supabase'
import type { Subscription, SubscriptionPlan } from '../types/database'

/** Lista os planos comerciais ativos (catálogo global da plataforma). */
export async function listPlans(): Promise<SubscriptionPlan[]> {
  const { data, error } = await requireSupabase()
    .from('subscription_plans')
    .select('*')
    .eq('is_active', true)
    .order('monthly_price_cents', { ascending: true })

  if (error) throw error
  return (data ?? []) as SubscriptionPlan[]
}

/** Devolve a subscrição atual do tenant, incluindo o plano associado. */
export async function getTenantSubscription(tenantId: string): Promise<Subscription | null> {
  const { data, error } = await requireSupabase()
    .from('subscriptions')
    .select('*, subscription_plans(*)')
    .eq('tenant_id', tenantId)
    .maybeSingle()

  if (error) throw error
  return (data as Subscription | null) ?? null
}

/**
 * Cria ou altera a subscrição do tenant.
 * A tabela `subscriptions` tem uma restrição única por tenant, pelo que o upsert
 * funciona tanto para o primeiro contrato como para uma mudança de plano.
 */
export async function changePlan(tenantId: string, planId: string): Promise<Subscription> {
  const now = new Date().toISOString()
  const { data, error } = await requireSupabase()
    .from('subscriptions')
    .upsert(
      {
        tenant_id: tenantId,
        plan_id: planId,
        status: 'active',
        started_at: now,
        canceled_at: null,
      },
      { onConflict: 'tenant_id' },
    )
    .select('*')
    .single()

  if (error) throw error
  return data as Subscription
}

/** Marca a subscrição como cancelada mantendo o histórico. */
export async function cancelSubscription(tenantId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('subscriptions')
    .update({ status: 'canceled', canceled_at: new Date().toISOString() })
    .eq('tenant_id', tenantId)

  if (error) throw error
}
