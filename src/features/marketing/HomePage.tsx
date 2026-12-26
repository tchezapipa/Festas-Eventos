import {
  ArrowRight,
  Bot,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Mail,
  MessageCircleMore,
  PackageCheck,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'

const capabilities = [
  {
    icon: Building2,
    title: 'Salões e espaços',
    text: 'Capacidade, localização, pacotes, disponibilidade e reservas no mesmo lugar.',
  },
  {
    icon: PackageCheck,
    title: 'Material e equipamento',
    text: 'Venda, aluguer, stock, cauções, devoluções e controlo de atrasos e reservas em excesso.',
  },
  {
    icon: CalendarCheck2,
    title: 'Operação sem conflitos',
    text: 'Bloqueios transacionais impedem reservas duplicadas de venues e stock.',
  },
  {
    icon: MessageCircleMore,
    title: 'WhatsApp profissional',
    text: 'Orçamentos e atendimento via API oficial, com consentimento e aprovação humana.',
  },
  {
    icon: Bot,
    title: 'Equipa de IA',
    text: 'Vendas, atendimento, conteúdo, SEO, CRM e análise coordenados por um orquestrador.',
  },
  {
    icon: TrendingUp,
    title: 'Marketing com aprovação',
    text: 'Calendário editorial, campanhas e conteúdo social preparados para revisão humana.',
  },
  {
    icon: Mail,
    title: 'Email marketing',
    text: 'Comunicação transacional e campanhas com registo de entregas por tenant.',
  },
  {
    icon: CalendarClock,
    title: 'Redes sociais',
    text: 'Agendamento de publicações e calendário editorial integrado às campanhas.',
  },
  {
    icon: CreditCard,
    title: 'Subscrições e billing',
    text: 'Planos, alteração de plano, histórico de subscrições e isolamento financeiro por tenant.',
  },
  {
    icon: Users,
    title: 'CRM e clientes',
    text: 'Leads, pipeline, scoring, interações e gestão de relacionamento com clientes.',
  },
]

const platformFeatures = [
  {
    icon: ShieldCheck,
    title: 'Isolamento multi-tenant',
    text: 'Cada organização opera com dados, clientes e catálogo próprios, protegidos por RLS na base de dados.',
  },
  {
    icon: Target,
    title: 'Aprovação humana na IA',
    text: 'Ações sensíveis dos agentes de IA exigem revisão e aprovação antes de serem executadas.',
  },
  {
    icon: Bot,
    title: 'Orquestrador de agentes',
    text: 'Ciclo de vida completo de tarefas: criação, fila, execução, aprovação e conclusão.',
  },
]

const steps = [
  { number: '01', title: 'Crie a sua loja', text: 'Configure catálogo, preços, localize o negócio e escolha o plano.' },
  { number: '02', title: 'Conecte os canais', text: 'Ative WhatsApp, email, redes sociais e pagamentos com credenciais próprias.' },
  { number: '03', title: 'Receba e automatize', text: 'Publique, negoceie, reserve e acompanhe resultados num único painel.' },
]

export function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-800 bg-slate-900 text-white">
        <div className="surface-grid absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <div className="absolute -right-32 -top-40 size-[34rem] rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute -left-32 bottom-0 size-80 rounded-full bg-amber-500/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 sm:py-28 lg:grid-cols-[1.05fr_.95fr] lg:px-8">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-white/10 px-3 py-1.5 text-xs font-bold text-brand-400 shadow-sm backdrop-blur">
              <Sparkles className="size-3.5" /> Plataforma de eventos para Angola
            </div>
            <h1 className="text-balance mt-6 text-4xl font-black leading-[1.04] tracking-[-0.04em] text-white sm:text-6xl">
              Todos os eventos começam com uma <span className="text-brand-400">BOA PLATAFORMA.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-balance text-lg leading-8 text-slate-300">
              Encontre espaços, alugue equipamentos, negoceie serviços e automatize o atendimento. Cada fornecedor opera a sua própria loja, com dados e clientes protegidos.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/marketplace">
                <Button size="lg" className="w-full sm:w-auto">
                  Explorar marketplace <ArrowRight className="size-4" />
                </Button>
              </Link>
              <Link to="/para-fornecedores">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  <Store className="size-4" /> Abrir a minha loja
                </Button>
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-400">
              {['AOA', 'Africa/Luanda', 'Isolamento por tenant'].map((item) => (
                <span key={item} className="inline-flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-400" /> {item}
                </span>
              ))}
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
            <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-brand-500/20 via-transparent to-amber-400/20 blur-2xl" />
            <Card className="relative overflow-hidden border-white/10 bg-slate-900/90 p-3 shadow-2xl backdrop-blur sm:p-4">
              <div className="rounded-2xl bg-slate-950 p-5 text-white sm:p-7">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-400">Pesquisa inteligente</p>
                    <p className="mt-1 text-lg font-bold">Encontre o que o evento precisa</p>
                  </div>
                  <span className="grid size-10 place-items-center rounded-xl bg-white/10">
                    <Search className="size-5" />
                  </span>
                </div>

                <div className="mt-6 rounded-2xl bg-white p-3 text-slate-950 shadow-xl">
                  <div className="flex items-center gap-3 rounded-xl border border-slate-200 px-3 py-3">
                    <Search className="size-4 text-slate-400" />
                    <span className="text-sm text-slate-400">Salão, material, serviço ou localização</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-600">Luanda</div>
                    <div className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-600">Data do evento</div>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-brand-50 px-3 py-3 text-sm text-brand-700">
                    <span>Resultados verificados</span>
                    <ArrowRight className="size-4" />
                  </div>
                </div>

                <div className="mt-6 grid grid-cols-3 gap-3">
                  {[
                    ['Espaços', 'Disponibilidade'],
                    ['Produtos', 'Venda / aluguer'],
                    ['Serviços', 'Orçamento'],
                  ].map(([title, subtitle]) => (
                    <div key={title} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <p className="text-xs text-slate-400">{subtitle}</p>
                      <p className="mt-1 text-sm font-bold">{title}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600 dark:text-brand-400">
              Funcionalidades da plataforma
            </p>
            <h2 className="text-balance mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
              Tudo o que o seu negócio de eventos precisa
            </h2>
            <p className="mt-4 text-slate-600 dark:text-slate-300">
              Desde a captação de clientes até ao pós-evento, com IA supervisionada e isolamento de dados por organização.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {platformFeatures.map(({ icon: Icon, title, text }) => (
              <Card key={title} className="group p-6 transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl dark:hover:border-brand-900">
                <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950 dark:text-brand-300">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-5 font-bold text-slate-950 dark:text-white">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{text}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600 dark:text-brand-400">Tudo num só lugar</p>
          <h2 className="text-balance mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
            Da primeiro contacto ao pós-evento
          </h2>
          <p className="mt-4 text-slate-600 dark:text-slate-300">
            Ferramentas operacionais para o negócio real, sem transformar dados fictícios em resultados apresentados como reais.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="group p-6 transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl dark:hover:border-brand-900">
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700 transition group-hover:bg-brand-600 group-hover:text-white dark:bg-brand-950 dark:text-brand-300">
                <Icon className="size-5" />
              </span>
              <h3 className="mt-5 font-bold text-slate-950 dark:text-white">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{text}</p>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600 dark:text-brand-400">Adoção simples</p>
              <h2 className="text-balance mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white sm:text-4xl">
                Do cadastro à primeira reserva
              </h2>
              <p className="mt-4 leading-7 text-slate-600 dark:text-slate-300">
                A arquitetura garante que cada etapa conserva a separação entre organizations e que integrações externas só avançam após validação técnica.
              </p>
            </div>
            <div className="grid gap-4">
              {steps.map((step) => (
                <div key={step.number} className="flex gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
                  <span className="text-sm font-black text-brand-600 dark:text-brand-400">{step.number}</span>
                  <div>
                    <h3 className="font-bold text-slate-950 dark:text-white">{step.title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl bg-slate-950 px-6 py-12 text-white sm:px-12 lg:flex lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-brand-400">
              <ShieldCheck className="size-5" /> Segurança multi-tenant desde a base de dados
            </div>
            <h2 className="text-balance mt-4 max-w-2xl text-3xl font-black tracking-tight">Pronto para criar a sua operação no EVENTOS HUB?</h2>
            <p className="mt-3 max-w-xl text-slate-400">Comece pela configuração real do Supabase e avance por fases validadas.</p>
          </div>
          <Link to="/para-fornecedores" className="mt-8 inline-block lg:mt-0">
            <Button size="lg">Criar conta fornecedor <ArrowRight className="size-4" /></Button>
          </Link>
        </div>
      </section>
    </>
  )
}
