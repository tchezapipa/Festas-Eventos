import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingState } from '../../components/ui/LoadingState'
import { requireSupabase, supabase } from '../../lib/supabase'
import { useTenant } from '../../contexts/TenantContext'
import type { MarketingCampaign } from '../../types/database'

export default function CampaignDetail() {
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const { activeTenant } = useTenant()
  const [campaign, setCampaign] = useState<MarketingCampaign | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const tenantId = activeTenant?.id

  const fetchCampaign = async () => {
    if (!supabase || !id) {
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const query = requireSupabase()
        .from('marketing_campaigns')
        .select('*')
        .eq('id', id)
      if (tenantId) query.eq('tenant_id', tenantId)
      const { data, error: fetchError } = await query.maybeSingle()
      if (fetchError) throw fetchError
      setCampaign((data ?? null) as MarketingCampaign | null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaign details')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCampaign()
  }, [id, tenantId])

  if (loading) {
    return <LoadingState label="A carregar campanha…" />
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

  if (!campaign) {
    return <EmptyState title="Campanha não encontrada" description="Não existe uma campanha com este identificador no tenant ativo." />
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{campaign.name}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm text-slate-500">Status: {campaign.status}</p>
          </div>
          <div>
            <Button
              onClick={() => navigate(`/app/marketing/campanhas/${campaign.id}/editar`)}
              className="bg-yellow-600 text-white px-3 py-1 rounded-md hover:bg-yellow-700"
            >
              Edit
            </Button>
          </div>
        </div>

        <div className="mt-4">
          <h3 className="text-lg font-medium mb-2 text-slate-950">Details</h3>
          {campaign.objective ? (
            <p className="text-sm text-slate-700">Objective: {campaign.objective}</p>
          ) : null}
          <p className="text-sm text-slate-700">
            Budget: R${(campaign.budget_cents ?? 0) / 100}.00
          </p>
          <p className="text-sm text-slate-700">
            Period: {campaign.start_at ? new Date(campaign.start_at).toLocaleDateString() : '—'} to{' '}
            {campaign.end_at ? new Date(campaign.end_at).toLocaleDateString() : '—'}
          </p>
        </div>

        <div className="mt-6">
          <h3 className="text-lg font-medium mb-2 text-slate-950">Description</h3>
          <p className="text-sm text-slate-700">{campaign.objective ?? 'Sem descrição.'}</p>
        </div>

        <div className="mt-6">
          <h3 className="text-lg font-medium mb-2 text-slate-950">Notes</h3>
          <p className="text-sm text-slate-700">{campaign.objective ?? 'Sem notas.'}</p>
        </div>

        <div className="flex justify-end mt-6 gap-2">
          <Button
            onClick={() => navigate("/app/marketing/campanhas")}
            className="bg-slate-200 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-300"
          >
            Back to List
          </Button>
          <Button
            onClick={() => navigate(`/app/marketing/campanhas/${campaign.id}/editar`)}
            className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
          >
            Edit
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
