import { Megaphone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { LoadingState } from '../../components/ui/LoadingState'
import { requireSupabase, supabase } from '../../lib/supabase'
import { useTenant } from '../../contexts/TenantContext'

interface Campaign {
  id: string
  name: string
  objective: string | null
  status: 'draft' | 'scheduled' | 'published' | 'completed'
  start_at: string | null
  end_at: string | null
  budget_cents: number
  created_at: string
}

export default function CampaignList() {
  const navigate = useNavigate()
  const { activeTenant } = useTenant()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const tenantId = activeTenant?.id

  const fetchCampaigns = async () => {
    if (!supabase) {
      setError('Supabase não está configurado.')
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const query = requireSupabase()
        .from('marketing_campaigns')
        .select('*')
        .order('created_at', { ascending: false })
      if (tenantId) query.eq('tenant_id', tenantId)
      const { data, error: fetchError } = await query
      if (fetchError) throw fetchError
      setCampaigns((data ?? []) as Campaign[])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load campaigns')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCampaigns()
  }, [tenantId])

  const handleCreateCampaign = () => {
    navigate('/app/marketing/campanhas/nova')
  }

  const handleOpenCampaign = (id: string) => {
    navigate(`/app/marketing/campanhas/${id}`)
  }

  if (loading) {
    return <LoadingState label="A carregar campanhas…" />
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
        <h1 className="text-2xl font-bold text-gray-800">Marketing Campaigns</h1>
        <Button
          onClick={handleCreateCampaign}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 transition-colors"
        >
          Create New Campaign
        </Button>
      </div>

      {campaigns.length === 0 ? (
        <EmptyState
          icon={Megaphone}
          title="Sem campanhas"
          description="Crie a primeira campanha para começar a planear o marketing do tenant."
          action={<Button onClick={handleCreateCampaign}>Criar campanha</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {campaigns.map((campaign) => (
            <div key={campaign.id} className="bg-white rounded-xl border border-slate-200 p-4 hover:shadow-md transition-shadow dark:bg-slate-950 dark:border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-lg font-semibold text-slate-950 dark:text-white">{campaign.name}</h3>
                  {campaign.objective ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">{campaign.objective}</p>
                  ) : null}
                </div>
                <Badge variant={campaign.status === 'published' ? 'success' : campaign.status === 'scheduled' ? 'warning' : 'neutral'}>
                  {campaign.status}
                </Badge>
              </div>
              <div className="mt-3 space-y-1">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Start: {campaign.start_at ? new Date(campaign.start_at).toLocaleString() : '—'}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  End: {campaign.end_at ? new Date(campaign.end_at).toLocaleString() : '—'}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Budget: R${(campaign.budget_cents ?? 0) / 100}.00
                </p>
              </div>
              <div className="mt-4">
                <Button
                  onClick={() => handleOpenCampaign(campaign.id)}
                  className="w-full bg-blue-600 text-white px-3 py-1 rounded-md hover:bg-blue-700 transition-colors"
                >
                  View Details
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
