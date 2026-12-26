import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Textarea } from '../../components/ui/Textarea'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase'
import { sendEmail } from '../../services/emailService'

interface EmailCampaign {
  to: string
  cc?: string
  bcc?: string
  subject: string
  body: string
}

export default function EmailCampaignEditor() {
  const [form, setForm] = useState<EmailCampaign>({
    to: '',
    subject: '',
    body: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const { activeTenant } = useTenant()
  const tenantId = activeTenant?.id

  const handleChange = (field: keyof EmailCampaign, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)
    setSuccess(null)

    if (!supabase || !tenantId) {
      setError('Supabase não está configurado ou sem tenant ativo.')
      setLoading(false)
      return
    }

    try {
      await sendEmail({
        tenantId,
        to: form.to,
        cc: form.cc,
        bcc: form.bcc,
        subject: form.subject,
        body: form.body,
      })

      setSuccess('Email enviado pelo fornecedor configurado.')
      setTimeout(() => {
        setForm({ to: '', subject: '', body: '' })
        setSuccess(null)
      }, 1000)
    } catch (err: any) {
      setError(err.message || 'Failed to send email')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email Campaign Editor</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <Input
            id="email-to"
            name="to"
            label="Recipient Email"
            value={form.to}
            onChange={(e) => handleChange('to', e.target.value)}
            required
            className="w-full"
          />
          <Input
            id="email-cc"
            name="cc"
            label="CC (Optional)"
            value={form.cc || ''}
            onChange={(e) => handleChange('cc', e.target.value)}
            className="w-full"
          />
          <Input
            id="email-bcc"
            name="bcc"
            label="BCC (Optional)"
            value={form.bcc || ''}
            onChange={(e) => handleChange('bcc', e.target.value)}
            className="w-full"
          />
          <Input
            id="email-subject"
            name="subject"
            label="Subject"
            value={form.subject}
            onChange={(e) => handleChange('subject', e.target.value)}
            required
            className="w-full"
          />
          <Textarea
            id="email-body"
            name="body"
            label="Email Body"
            value={form.body}
            onChange={(e) => handleChange('body', e.target.value)}
            rows={6}
            required
            className="w-full"
          />
        </div>

        <div className="flex justify-end gap-2 mt-4">
          <Button
            onClick={() => setError(null)}
            className="bg-slate-200 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-300 disabled:opacity-60"
            disabled={loading}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            className="bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors"
            disabled={loading}
          >
            {loading ? 'Sending...' : 'Send Email'}
          </Button>
        </div>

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
  )
}
