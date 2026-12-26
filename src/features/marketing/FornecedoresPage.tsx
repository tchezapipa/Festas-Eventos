import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Bot, CalendarDays, CheckCircle2, ShieldCheck, Sparkles, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { ErrorState } from '../../components/ui/ErrorState'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { listPlans } from '../../services/billingService'

const benefits = [
  {
    icon: Store,
    title: 'A sua loja isolada',
    description: 'Catálogo de produtos e salões, preços, stock e disponibilidade protegidos por RLS por organização.',
  },
  {
    icon: CalendarDays,
    title: 'Reservas sem conflitos',
    description: 'Bloqueio de datas e exclusão de gama no PostgreSQL impedem reservas duplicadas do mesmo salão.',
  },
  {
    icon: Bot,
    title: 'Equipa de 10 agentes de IA',
    description: 'Marketing, vendas, WhatsApp e análise, com ferramentas autorizadas e aprovação humana para ações sensíveis.',
  },
  {
    icon: ShieldCheck,
    title: 'Pagamentos reais',
    description: 'Nenhum pagamento é confirmado sem validação do fornecedor/parceiro. Sem simulações.',
  },
]

export function FornecedoresPage() {
  const plansQuery = useQuery({
    queryKey: ['public-subscription-plans'],
    enabled: Boolean(supabase),
    queryFn: listPlans,
  })

  return (
    <div className="space-y-16 pb-4">
      <section className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-16 text-white sm:px-12">
        <div className="surface-grid absolute inset-0 opacity-20" />
        <div className="relative max-w-3xl">
          <Badge variant="brand"><Sparkles className="mr-1 size-3.5" /> Para fornecedores</Badge>
          <h1 className="text-balance mt-5 text-4xl font-black tracking-[-0.03em] sm:text-5xl">
            Abra a sua operação de eventos em Angola.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
            Produtos, salões, reservas, encomendas, CRM, marketing e agentes de IA — numa única plataforma multi-tenant, com os seus dados isolados.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link to="/registar">
              <Button size="lg" className="w-full sm:w-auto">Criar conta gratuita <ArrowRight className="size-4" /></Button>
            </Link>
            <Link to="/marketplace">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">Explorar marketplace</Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map(({ icon: Icon, title, description }) => (
            <Card key={title} className="p-5">
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <Icon className="size-5" />
              </span>
              <p className="mt-4 font-bold text-slate-950 dark:text-white">{title}</p>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{description}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <PageHeader
          eyebrow="Planos"
          title="Comece no Starter e cresça sem trocar de plataforma"
          description="Limites reais por plano, aplicados no backend. Sem letras pequenas."
        />

        {plansQuery.isLoading ? <LoadingState label="A carregar planos…" /> : null}
        {plansQuery.isError ? (
          <ErrorState message={getErrorMessage(plansQuery.error)} onRetry={() => void plansQuery.refetch()} />
        ) : null}

        {!plansQuery.isLoading && !plansQuery.isError ? (
          (plansQuery.data ?? []).length === 0 ? (
            <EmptyPlans />
          ) : (
            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(plansQuery.data ?? []).map((plan) => (
                <Card key={plan.id} className="flex flex-col p-6">
                  <CardHeader className="p-0">
                    <CardTitle>{plan.name}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col p-0">
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{plan.description ?? ''}</p>
                    <p className="mt-5 text-3xl font-black text-slate-950 dark:text-white">
                      {formatCurrency(plan.monthly_price_cents / 100)}
                      <span className="text-sm font-medium text-slate-400">/mês</span>
                    </p>
                    <ul className="mt-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                      <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {plan.max_users} utilizadores</li>
                      <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {plan.max_products} produtos</li>
                      <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {plan.max_reservations} reservas</li>
                      <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {plan.max_ai_agents} agentes de IA</li>
                      <li className="flex items-center gap-2"><CheckCircle2 className="size-4 text-emerald-500" /> {plan.max_campaigns} campanhas</li>
                    </ul>
                    <Link to="/registar" className="mt-6">
                      <Button className="w-full" variant={plan.key === 'professional' ? 'primary' : 'outline'}>Escolher {plan.name}</Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          )
        ) : null}
      </section>
    </div>
  )
}

function EmptyPlans() {
  return (
    <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      Os planos ainda não foram configurados. Aplique a migration <code>202611240004</code> no Supabase para carregar o catálogo.
    </div>
  )
}
