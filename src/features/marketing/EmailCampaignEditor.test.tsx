import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendEmail } from '../../services/emailService'
import EmailCampaignEditor from './EmailCampaignEditor'

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}))

vi.mock('../../contexts/TenantContext', () => ({
  useTenant: () => ({ activeTenant: { id: 'tenant-1', name: 'Organização Teste' } }),
}))

vi.mock('../../lib/supabase', () => ({
  supabase: {},
  requireSupabase: vi.fn(),
}))

vi.mock('../../services/emailService', () => ({
  sendEmail: vi.fn(),
}))

describe('EmailCampaignEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(sendEmail).mockResolvedValue({ id: 'email-1', status: 'sent' })
  })

  it('envia via Edge Function send-email com o tenant ativo', async () => {
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <EmailCampaignEditor />
      </QueryClientProvider>,
    )

    await user.type(screen.getByLabelText('Recipient Email'), 'cliente@example.ao')
    await user.type(screen.getByLabelText('Subject'), 'Proposta de salão')
    await user.type(screen.getByLabelText('Email Body'), 'Segue a proposta detalhada.')
    await user.click(screen.getByRole('button', { name: /send email/i }))

    await waitFor(() =>
      expect(sendEmail).toHaveBeenCalledWith({
        tenantId: 'tenant-1',
        to: 'cliente@example.ao',
        cc: undefined,
        bcc: undefined,
        subject: 'Proposta de salão',
        body: 'Segue a proposta detalhada.',
      }),
    )
    expect(await screen.findByText(/email enviado pelo fornecedor configurado/i)).toBeInTheDocument()
  })

  it('mostra o erro quando o fornecedor de email não está configurado', async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error('Serviço de email não configurado.'))
    const user = userEvent.setup()
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <EmailCampaignEditor />
      </QueryClientProvider>,
    )

    await user.type(screen.getByLabelText('Recipient Email'), 'cliente@example.ao')
    await user.type(screen.getByLabelText('Subject'), 'Teste')
    await user.type(screen.getByLabelText('Email Body'), 'Corpo')
    await user.click(screen.getByRole('button', { name: /send email/i }))

    expect(await screen.findByText(/serviço de email não configurado/i)).toBeInTheDocument()
  })
})
