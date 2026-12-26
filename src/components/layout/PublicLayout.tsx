import { Menu, Sparkles, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/Button'

const navigation = [
  { label: 'Marketplace', to: '/marketplace' },
  { label: 'Salões', to: '/saloes' },
  { label: 'Para fornecedores', to: '/para-fornecedores' },
]

export function PublicLayout({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-white text-slate-950 dark:bg-slate-950 dark:text-white">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5" aria-label="EVENTOS HUB — início">
            <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-white shadow-lg shadow-brand-600/20">
              <Sparkles className="size-5" aria-hidden="true" />
            </span>
            <span className="text-base font-black tracking-tight">EVENTOS <span className="text-brand-600">HUB</span></span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Navegação principal">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `text-sm font-semibold transition ${
                    isActive ? 'text-brand-700 dark:text-brand-400' : 'text-slate-600 hover:text-slate-950 dark:text-slate-300 dark:hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            <Link
              to={user ? '/app' : '/entrar'}
              className="inline-flex h-10 items-center rounded-xl bg-slate-950 px-4 text-sm font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
            >
              {user ? 'Abrir painel' : 'Entrar'}
            </Link>
          </div>

          <Button
            className="md:hidden"
            variant="ghost"
            size="icon"
            onClick={() => setMobileOpen((value) => !value)}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
            aria-label={mobileOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>

        {mobileOpen ? (
          <div id="public-mobile-menu" className="border-t border-slate-200 bg-white p-4 md:hidden dark:border-slate-800 dark:bg-slate-950">
            <nav className="flex flex-col gap-1" aria-label="Navegação móvel">
              {navigation.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {item.label}
                </NavLink>
              ))}
              <Link
                to={user ? '/app' : '/entrar'}
                onClick={() => setMobileOpen(false)}
                className="mt-2 rounded-xl bg-slate-950 px-3 py-3 text-center text-sm font-bold text-white dark:bg-white dark:text-slate-950"
              >
                {user ? 'Abrir painel' : 'Entrar'}
              </Link>
            </nav>
          </div>
        ) : null}
      </header>

      <main>{children}</main>

      <footer className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-lg bg-brand-600 text-white">
                <Sparkles className="size-4" />
              </span>
              <span className="font-black">EVENTOS HUB</span>
            </div>
            <p className="mt-3 max-w-sm text-sm leading-6 text-slate-500 dark:text-slate-400">
              A infraestrutura digital para salões, equipamentos e serviços de eventos em Angola.
            </p>
          </div>
          <div>
            <p className="text-sm font-bold">Plataforma</p>
            <div className="mt-3 flex flex-col gap-2 text-sm text-slate-500 dark:text-slate-400">
              <Link to="/marketplace" className="hover:text-brand-700">Marketplace</Link>
              <Link to="/saloes" className="hover:text-brand-700">Espaços para eventos</Link>
              <Link to="/para-fornecedores" className="hover:text-brand-700">Abrir loja</Link>
            </div>
          </div>
          <div>
            <p className="text-sm font-bold">Operação segura</p>
            <p className="mt-3 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Pagamentos e mensagens são confirmados apenas após validação do respetivo fornecedor oficial.
            </p>
          </div>
        </div>
        <div className="border-t border-slate-200 px-4 py-4 text-center text-xs text-slate-400 dark:border-slate-800">
          © {new Date().getFullYear()} EVENTOS HUB. Todos os direitos reservados.
        </div>
      </footer>
    </div>
  )
}
