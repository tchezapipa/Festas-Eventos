import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarClock,
  CircleDollarSign,
  Mail,
  Megaphone,
  Plus,
  Send,
  TrendingUp,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency, formatDate } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { EmailLog, MarketingCampaign, SocialPost } from '../../types/database'
import { MarketingTabs } from './MarketingTabs'

const statusVariant = {
  draft: 'neutral',
  scheduled: 'warning',
  published: 'success',
  completed: 'info',
} as const

export default function MarketingDashboard() {
  const navigate = useNavigate()
  const { activeTenant } = useTenant()
  const enabled = Boolean(supabase && activeTenant)

  const campaignsQuery = useQuery({
    queryKey: ['marketing-campaigns', activeTenant?.id],
    enabled,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('marketing_campaigns')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as MarketingCampaign[]
    },
  })

  const postsQuery = useQuery({
    queryKey: ['social-posts-summary', activeTenant?.id],
    enabled,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('social_posts')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      return (data ?? []) as SocialPost[]
    },
  })

  const emailsQuery = useQuery({
    queryKey: ['email-logs-summary', activeTenant?.id],
    enabled,
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('email_logs')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
        .limit(20)
      if (error) throw error
      return (data ?? []) as EmailLog[]
    },
  })

  const campaigns = campaignsQuery.data ?? []
  const posts = postsQuery.data ?? []
  const emails = emailsQuery.data ?? []

  const activeCampaigns = campaigns.filter((campaign) => campaign.status === 'published' || campaign.status === 'scheduled')
  const totalBudget = campaigns.reduce((total, campaign) => total + (campaign.budget_cents ?? 0), 0)
  const scheduledPosts = posts.filter((post) => post.status === 'scheduled').length

  const isLoading = campaignsQuery.isLoading || postsQuery.isLoading || emailsQuery.isLoading
  const error = campaignsQuery.error ?? postsQuery.error ?? emailsQuery.error

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Crescimento"
        title="Marketing"
        description="Planeie campanhas, comunique por email e agende conteúdo nas redes sociais — sempre dentro do tenant ativo."
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <MarketingTabs />
        <Button onClick={() => navigate('/app/marketing/campanhas/nova')}>
          <Plus className="size-4" /> Nova campanha
        </Button>
      </div>

      {!activeTenant ? (
        <EmptyState
          icon={Megaphone}
          title="Nenhuma organização selecionada"
          description="Escolha uma organização no menu lateral para gerir as campanhas de marketing."
        />
      ) : null}

      {activeTenant && isLoading ? <LoadingState label="A carregar o painel de marketing…" /> : null}
      {activeTenant && error ? (
        <ErrorState
          message={getErrorMessage(error)}
          onRetry={() => {
            void campaignsQuery.refetch()
            void postsQuery.refetch()
            void emailsQuery.refetch()
          }}
        />
      ) : null}

      {activeTenant && !isLoading && !error ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Campanhas', value: campaigns.length, hint: `${activeCampaigns.length} ativas`, icon: Megaphone },
              { label: 'Orçamento total', value: formatCurrency(totalBudget / 100), hint: 'soma das campanhas', icon: CircleDollarSign },
              { label: 'Emails enviados', value: emails.length, hint: 'últimos registos', icon: Send },
              { label: 'Posts agendados', value: scheduledPosts, hint: `${posts.length} publicações`, icon: CalendarClock },
            ].map((metric) => (
              <Card key={metric.label} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{metric.label}</p>
                    <p className="mt-2 truncate text-2xl font-black text-slate-950 dark:text-white">{metric.value}</p>
                    <p className="mt-1 text-xs text-slate-400">{metric.hint}</p>
                  </div>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                    <metric.icon className="size-5" aria-hidden="true" />
                  </span>
                </div>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.4fr_.6fr]">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-4">
                <CardTitle>Campanhas recentes</CardTitle>
                <Link
                  to="/app/marketing/campanhas"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
                >
                  Ver todas <ArrowRight className="size-4" />
                </Link>
              </CardHeader>
              <CardContent className="pt-4">
                {campaigns.length === 0 ? (
                  <EmptyState
                    icon={Megaphone}
                    title="Ainda sem campanhas"
                    description="Crie a primeira campanha para planear orçamento, período e objetivo."
                    action={
                      <Button onClick={() => navigate('/app/marketing/campanhas/nova')}>Criar campanha</Button>
                    }
                  />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {campaigns.slice(0, 5).map((campaign) => (
                      <div key={campaign.id} className="flex items-center justify-between gap-4 py-3">
                        <div className="min-w-0">
                          <Link
                            to={`/app/marketing/campanhas/${campaign.id}`}
                            className="truncate font-semibold text-slate-900 hover:text-brand-700 dark:text-white dark:hover:text-brand-300"
                          >
                            {campaign.name}
                          </Link>
                          <p className="mt-0.5 truncate text-xs text-slate-400">
                            {campaign.objective || 'Sem objetivo definido'} · {formatDate(campaign.start_at)}
                          </p>
                        </div>
                        <Badge variant={statusVariant[campaign.status]}>{campaign.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <Card className="p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  <Mail className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-bold text-slate-950 dark:text-white">Email marketing</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Envie comunicados e acompanhe o histórico de entregas do tenant.
                </p>
                <Button variant="outline" className="mt-4 w-full" onClick={() => navigate('/app/marketing/email')}>
                  Abrir editor de email
                </Button>
              </Card>

              <Card className="p-5">
                <span className="grid size-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  <TrendingUp className="size-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3 font-bold text-slate-950 dark:text-white">Redes sociais</h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Agende publicações e mantenha o calendário editorial em dia.
                </p>
                <Button variant="outline" className="mt-4 w-full" onClick={() => navigate('/app/marketing/social')}>
                  Agendar publicação
                </Button>
              </Card>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
