import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Referral, ReferralReward } from '../../types/database'
import { ReferralsPage } from './ReferralsPage'
import {
  createReferral,
  listReferralRewards,
  listReferrals,
  setRewardStatus,
} from '../../services/referralService'

vi.mock('../../contexts/TenantContext', () => ({
  useTenant: () => ({
    activeTenant: { id: 'tenant-1', name: 'Organização Teste' },
    hasPermission: () => true,
  }),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {},
  requireSupabase: vi.fn(),
}))

vi.mock('../../services/referralService', () => ({
  listReferrals: vi.fn(),
  listReferralRewards: vi.fn(),
  createReferral: vi.fn(),
  updateReferral: vi.fn(),
  deleteReferral: vi.fn(),
  convertReferral: vi.fn(),
  setRewardStatus: vi.fn(),
}))

const referral: Referral = {
  id: 'referral-1',
  tenant_id: 'tenant-1',
  code: 'EH-ABCDEFGH',
  referrer_customer_id: null,
  referrer_user_id: null,
  referred_name: 'Ana Miguel',
  referred_email: 'ana@example.ao',
  referred_phone: null,
  reward_percent: 5,
  status: 'qualified',
  source: 'site',
  notes: null,
  converted_order_id: null,
  converted_booking_id: null,
  expires_at: null,
  created_at: '2026-01-02T10:00:00.000Z',
  updated_at: '2026-01-02T10:00:00.000Z',
}

const reward: ReferralReward = {
  id: 'reward-1',
  tenant_id: 'tenant-1',
  referral_id: 'referral-1',
  amount_cents: 150000,
  status: 'pending',
  approved_by: null,
  paid_at: null,
  notes: null,
  created_at: '2026-01-03T10:00:00.000Z',
  updated_at: '2026-01-03T10:00:00.000Z',
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <ReferralsPage />
    </QueryClientProvider>,
  )
}

describe('ReferralsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(listReferrals).mockResolvedValue([referral])
    vi.mocked(listReferralRewards).mockResolvedValue([reward])
    vi.mocked(setRewardStatus).mockResolvedValue(undefined)
    vi.mocked(createReferral).mockResolvedValue({ ...referral, id: 'referral-2', code: 'EH-ZYXWVUTS' })
  })

  it('lista indicações e recompensas do tenant ativo', async () => {
    renderPage()

    expect(await screen.findByText('EH-ABCDEFGH')).toBeInTheDocument()
    expect(screen.getByText('Ana Miguel')).toBeInTheDocument()
    expect(screen.getByText('5%')).toBeInTheDocument()
    expect(listReferrals).toHaveBeenCalledWith('tenant-1')
    expect(listReferralRewards).toHaveBeenCalledWith('tenant-1')
  })

  it('aprova uma recompensa pendente', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('EH-ABCDEFGH')
    await user.click(screen.getByRole('button', { name: 'Aprovar' }))

    await waitFor(() => expect(setRewardStatus).toHaveBeenCalledWith('reward-1', 'approved'))
  })

  it('cria uma nova indicação', async () => {
    const user = userEvent.setup()
    renderPage()

    await screen.findByText('EH-ABCDEFGH')
    await user.click(screen.getByRole('button', { name: /nova indicação/i }))
    await user.type(screen.getByLabelText('Nome do indicado'), 'Carlos Silva')
    await user.click(screen.getByRole('button', { name: /^Registar$/ }))

    await waitFor(() =>
      expect(createReferral).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          referredName: 'Carlos Silva',
          rewardPercent: 5,
        }),
      ),
    )
  })
})
