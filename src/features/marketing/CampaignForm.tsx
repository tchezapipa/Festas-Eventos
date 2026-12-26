import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTenant } from '../../contexts/TenantContext'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { requireSupabase, supabase } from '../../lib/supabase'

export default function CampaignForm() {
  const navigate = useNavigate()
  const { id: routeId } = useParams<{ id: string }>()
  const { activeTenant } = useTenant()
  const [form, setForm] = useState<{
    name: string
    objective: string
    status: 'draft' | 'scheduled' | 'published' | 'completed'
    start_at: string
    end_at: string
    budget_cents: number
  }>({
    name: '',
    objective: '',
    status: 'draft',
    start_at: '',
    end_at: '',
    budget_cents: 0,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const tenantId = activeTenant?.id

  const loadForm = async (campaignId?: string) => {
    if (!campaignId || !supabase) {
      setLoading(false)
      return
    }
    try {
      const query = requireSupabase()
        .from('marketing_campaigns')
        .select('*')
        .eq('id', campaignId)
      if (tenantId) query.eq('tenant_id', tenantId)
      const { data, error: fetchError } = await query.maybeSingle()
      if (fetchError) throw fetchError
      if (data) {
        setForm({
          name: data.name,
          objective: data.objective ?? '',
          status: data.status as 'draft' | 'scheduled' | 'published' | 'completed',
          start_at: data.start_at ?? '',
          end_at: data.end_at ?? '',
          budget_cents: data.budget_cents ?? 0,
        })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaign data')
    } finally {
      setLoading(false)
      setError(null)
      setSuccess(null)
    }
  }

  useEffect(() => {
    loadForm(routeId)
  }, [routeId])

  const handleChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const campaignId = routeId
      if (!campaignId && !tenantId) {
        throw new Error('Selecione uma organização antes de criar uma campanha.')
      }
      const client = requireSupabase()
      let result
      if (campaignId) {
        result = await client
          .from('marketing_campaigns')
          .update({
            name: form.name,
            objective: form.objective,
            status: form.status,
            start_at: form.start_at || null,
            end_at: form.end_at || null,
            budget_cents: form.budget_cents,
            updated_at: new Date().toISOString(),
          })
          .eq('id', campaignId)
      } else {
        result = await client.from('marketing_campaigns').insert({
          tenant_id: tenantId,
          name: form.name,
          objective: form.objective,
          status: form.status,
          start_at: form.start_at || null,
          end_at: form.end_at || null,
          budget_cents: form.budget_cents,
        })
      }
      if (result.error) throw result.error

      setSuccess('Campaign saved successfully!')
      setTimeout(() => {
        navigate('/app/marketing/campanhas')
      }, 1000)
    } catch (err: any) {
      setError(err.message || 'Failed to save campaign')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6">
      <Card>
        <CardHeader>
          <CardTitle>Campaign Management</CardTitle>
        </CardHeader>
        <CardContent>
          {success && (
            <div className="mb-4 bg-green-100 border border-green-200 text-green-700 px-4 py-3 rounded-md">
              <strong className="font-bold">Success:</strong> {success}
            </div>
          )}
          {error && (
            <div className="mb-4 bg-red-100 border border-red-200 text-red-700 px-4 py-3 rounded-md">
              <strong className="font-bold">Error:</strong> {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div className="md:col-span-2">
              <Card className="p-4">
                <h3 className="text-lg font-medium mb-3 text-slate-950">Basic Information</h3>
                <Input
                  label="Campaign Name"
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  required
                  className="w-full"
                />
                <Input
                  label="Objective"
                  value={form.objective}
                  onChange={(e) => handleChange('objective', e.target.value)}
                  required
                  className="w-full"
                />
                <Select
                  label="Status"
                  value={form.status}
                  onChange={(e) => handleChange('status', e.target.value as CampaignStatus)}
                  className="w-full"
                >
                  <option value="draft">Draft</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="published">Published</option>
                  <option value="completed">Completed</option>
                </Select>
                <Input
                  label="Start Date"
                  value={form.start_at}
                  type="date"
                  onChange={(e) => handleChange('start_at', e.target.value)}
                  required
                  className="w-full"
                />
                <Input
                  label="End Date"
                  value={form.end_at}
                  type="date"
                  onChange={(e) => handleChange('end_at', e.target.value)}
                  required
                  className="w-full"
                />
              </Card>
            </div>
            <div className="md:col-span-2">
              <Card className="p-4">
                <h3 className="text-lg font-medium mb-3 text-slate-950">Budget & Timing</h3>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-sm font-medium">Budget (Cents)</label>
                    <Input
                      type="number"
                      value={String(form.budget_cents)}
                      onChange={(e) => handleChange('budget_cents', e.target.value)}
                      min="0"
                      required
                      className="w-full text-right"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium">Start Date</label>
                    <Input
                      type="date"
                      value={form.start_at}
                      required
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium">End Date</label>
                    <Input
                      type="date"
                      value={form.end_at}
                      required
                      className="w-full"
                    />
                  </div>
                </div>
              </Card>
            </div>
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <Button
              onClick={() => navigate(-1)}
              className="bg-slate-200 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-300"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Campaign'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

type CampaignStatus = 'draft' | 'scheduled' | 'published' | 'completed'
