import { requireSupabase } from '../lib/supabase'
import { generateReferralCode, type ReferralStatusValue, type RewardStatusValue } from '../lib/referrals'
import type { Referral, ReferralReward } from '../types/database'

export type CreateReferralInput = {
  tenantId: string
  referredName: string
  referredEmail?: string
  referredPhone?: string
  rewardPercent?: number
  source?: string
  notes?: string
  referrerCustomerId?: string
  referrerUserId?: string
  expiresAt?: string
}

export type UpdateReferralInput = {
  referredName?: string
  referredEmail?: string | null
  referredPhone?: string | null
  rewardPercent?: number
  status?: ReferralStatusValue
  source?: string | null
  notes?: string | null
  expiresAt?: string | null
}

export async function listReferrals(tenantId: string, limit = 200): Promise<Referral[]> {
  const { data, error } = await requireSupabase()
    .from('referrals')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as Referral[]
}

export async function createReferral(input: CreateReferralInput): Promise<Referral> {
  const name = input.referredName.trim()
  if (name.length < 2) throw new Error('Indique o nome do cliente indicado.')

  const { data, error } = await requireSupabase()
    .from('referrals')
    .insert({
      tenant_id: input.tenantId,
      code: generateReferralCode(),
      referred_name: name,
      referred_email: input.referredEmail?.trim() || null,
      referred_phone: input.referredPhone?.trim() || null,
      reward_percent: input.rewardPercent ?? 5,
      source: input.source?.trim() || null,
      notes: input.notes?.trim() || null,
      referrer_customer_id: input.referrerCustomerId || null,
      referrer_user_id: input.referrerUserId || null,
      expires_at: input.expiresAt || null,
      status: 'pending',
    })
    .select('*')
    .single()
  if (error) throw error
  return data as Referral
}

export async function updateReferral(id: string, input: UpdateReferralInput): Promise<void> {
  const patch: Partial<Referral> = { updated_at: new Date().toISOString() }
  if (input.referredName !== undefined) patch.referred_name = input.referredName
  if (input.referredEmail !== undefined) patch.referred_email = input.referredEmail
  if (input.referredPhone !== undefined) patch.referred_phone = input.referredPhone
  if (input.rewardPercent !== undefined) patch.reward_percent = input.rewardPercent
  if (input.status !== undefined) patch.status = input.status
  if (input.source !== undefined) patch.source = input.source
  if (input.notes !== undefined) patch.notes = input.notes
  if (input.expiresAt !== undefined) patch.expires_at = input.expiresAt

  const { error } = await requireSupabase().from('referrals').update(patch).eq('id', id)
  if (error) throw error
}

export async function deleteReferral(id: string): Promise<void> {
  const { error } = await requireSupabase().from('referrals').delete().eq('id', id)
  if (error) throw error
}

/** Converte a indicação e cria a recompensa pendente de forma transacional. */
export async function convertReferral(input: {
  referralId: string
  amountCents: number
  orderId?: string
  bookingId?: string
  notes?: string
}): Promise<string> {
  const { data, error } = await requireSupabase().rpc('fn_register_referral_conversion', {
    p_referral_id: input.referralId,
    p_amount_cents: Math.max(0, Math.round(input.amountCents)),
    p_order_id: input.orderId || null,
    p_booking_id: input.bookingId || null,
    p_notes: input.notes?.trim() || null,
  })
  if (error) throw error
  if (!data) throw new Error('A conversão não devolveu o identificador da recompensa.')
  return data as string
}

export async function listReferralRewards(tenantId: string, limit = 200): Promise<ReferralReward[]> {
  const { data, error } = await requireSupabase()
    .from('referral_rewards')
    .select('*, referrals(id, code, referred_name)')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return (data ?? []) as ReferralReward[]
}

export async function setRewardStatus(id: string, status: RewardStatusValue): Promise<void> {
  const patch: Partial<ReferralReward> = { status, updated_at: new Date().toISOString() }
  if (status === 'paid') patch.paid_at = new Date().toISOString()
  const { error } = await requireSupabase().from('referral_rewards').update(patch).eq('id', id)
  if (error) throw error
}
