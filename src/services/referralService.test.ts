import { beforeEach, describe, expect, it, vi } from 'vitest'
import { requireSupabase } from '../lib/supabase'
import { convertReferral, createReferral, setRewardStatus } from './referralService'

vi.mock('../lib/supabase', () => ({ requireSupabase: vi.fn() }))

const mockedRequireSupabase = vi.mocked(requireSupabase)

function fakeClient(overrides: Record<string, unknown> = {}) {
  const insert = vi.fn((_payload: Record<string, unknown>) => ({
    select: () => ({
      single: async () => ({ data: { id: 'referral-1', code: 'EH-ABCDEFGH' }, error: null }),
    }),
  }))
  const update = vi.fn((_patch: Record<string, unknown>) => ({ eq: async () => ({ error: null }) }))

  const client = {
    from: vi.fn(() => ({ insert, update })),
    rpc: vi.fn(async () => ({ data: 'reward-1', error: null })),
    ...overrides,
  }
  return { client, insert, update }
}

describe('referralService', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('cria indicação com código gerado e percentagem por defeito', async () => {
    const { client, insert } = fakeClient()
    mockedRequireSupabase.mockReturnValue(client as never)

    const referral = await createReferral({
      tenantId: 'tenant-1',
      referredName: '  Ana Miguel  ',
      rewardPercent: 7.5,
    })

    expect(referral.id).toBe('referral-1')
    expect(insert).toHaveBeenCalledTimes(1)
    const payload = insert.mock.calls[0]?.[0] as Record<string, unknown>
    expect(payload.tenant_id).toBe('tenant-1')
    expect(payload.referred_name).toBe('Ana Miguel')
    expect(payload.reward_percent).toBe(7.5)
    expect(payload.status).toBe('pending')
    expect(String(payload.code)).toMatch(/^EH-[A-HJ-NP-Z2-9]{8}$/)
  })

  it('rejeita nomes demasiado curtos sem chamar a base de dados', async () => {
    const { client, insert } = fakeClient()
    mockedRequireSupabase.mockReturnValue(client as never)

    await expect(createReferral({ tenantId: 'tenant-1', referredName: 'A' })).rejects.toThrow()
    expect(insert).not.toHaveBeenCalled()
  })

  it('converte a indicação arredondando o valor para cêntimos', async () => {
    const { client } = fakeClient()
    mockedRequireSupabase.mockReturnValue(client as never)

    const rewardId = await convertReferral({ referralId: 'referral-1', amountCents: 1234.6, notes: '  ok  ' })

    expect(rewardId).toBe('reward-1')
    expect(client.rpc).toHaveBeenCalledWith('fn_register_referral_conversion', {
      p_referral_id: 'referral-1',
      p_amount_cents: 1235,
      p_order_id: null,
      p_booking_id: null,
      p_notes: 'ok',
    })
  })

  it('regista data de pagamento apenas ao marcar recompensa como paga', async () => {
    const updatePaid = vi.fn((_patch: Record<string, unknown>) => ({ eq: async () => ({ error: null }) }))
    const updatePending = vi.fn((_patch: Record<string, unknown>) => ({ eq: async () => ({ error: null }) }))
    mockedRequireSupabase
      .mockReturnValueOnce({ from: () => ({ update: updatePaid }) } as never)
      .mockReturnValueOnce({ from: () => ({ update: updatePending }) } as never)

    await setRewardStatus('reward-1', 'paid')
    await setRewardStatus('reward-2', 'approved')

    const paidPatch = updatePaid.mock.calls[0]?.[0] as Record<string, unknown>
    const approvedPatch = updatePending.mock.calls[0]?.[0] as Record<string, unknown>
    expect(paidPatch.status).toBe('paid')
    expect(paidPatch.paid_at).toBeTruthy()
    expect(approvedPatch.status).toBe('approved')
    expect(approvedPatch.paid_at).toBeUndefined()
  })
})
