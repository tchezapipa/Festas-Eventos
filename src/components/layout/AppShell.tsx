import {
  Bot,
  Building2,
  CalendarDays,
  Banknote,
  ChevronDown,
  ClipboardList,
  FileText,
  Gift,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  Settings,
  ShoppingBag,
  Sun,
  Users,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { initials } from '../../lib/format'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'

type NavItem = {
  label: string
  to: string
  icon: LucideIcon
  permission?: string
}

const navGroups: { label: string; items: NavItem[] }[] = [
  {
    label: 'Operação',
    items: [
      { label: 'Visão geral', to: '/app', icon: LayoutDashboard },
      { label: 'Produtos', to: '/app/produtos', icon: Package, permission: 'catalog.manage' },
      { label: 'Serviços', to: '/app/catalogo/servicos', icon: Wrench, permission: 'catalog.manage' },
      { label: 'Salões', to: '/app/salao', icon: Building2, permission: 'venues.manage' },
      { label: 'Reservas', to: '/app/reservas', icon: CalendarDays, permission: 'bookings.manage' },
      { label: 'Encomendas', to: '/app/encomendas', icon: ShoppingBag, permission: 'orders.manage' },
      { label: 'Orçamentos', to: '/app/orcamentos', icon: FileText, permission: 'orders.manage' },
      { label: 'Pagamentos', to: '/app/pagamentos', icon: Banknote, permission: 'payments.manage' },
    ],
  },
  {
    label: 'Relacionamento',
    items: [
      { label: 'CRM', to: '/app/crm', icon: ClipboardList, permission: 'crm.manage' },
      { label: 'Clientes', to: '/app/clientes', icon: Users, permission: 'customers.manage' },
    ],
  },
  {
    label: 'Crescimento',
    items: [
      { label: 'Marketing', to: '/app/marketing', icon: Megaphone, permission: 'marketing.manage' },
      { label: 'Indicações', to: '/app/referrals', icon: Gift, permission: 'referrals.manage' },
      { label: 'Equipa de IA', to: '/app/ia', icon: Bot, permission: 'ai.manage' },
    ],
  },
]

export function AppShell({ children }: { children?: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('eventos-hub.theme') === 'dark')
  const { profile, signOut } = useAuth()
  const { tenants, activeTenant, switchTenant, hasPermission } = useTenant()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode)
    localStorage.setItem('eventos-hub.theme', darkMode ? 'dark' : 'light')
  }, [darkMode])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const visibleGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.permission || hasPermission(item.permission)),
    }))
    .filter((group) => group.items.length > 0)

  const handleSignOut = async () => {
    await signOut()
    navigate('/entrar')
  }

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <div className="flex h-18 items-center justify-between border-b border-white/10 px-5">
        <Link to="/app" className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-500 text-sm font-black text-white">EH</span>
          <span className="text-sm font-black tracking-tight text-white">EVENTOS HUB</span>
        </Link>
        <Button variant="ghost" size="icon" className="text-slate-400 hover:bg-white/10 hover:text-white lg:hidden" onClick={() => setMobileOpen(false)} aria-label="Fechar menu">
          <X className="size-5" />
        </Button>
      </div>

      <div className="border-b border-white/10 p-4">
        <label htmlFor="tenant-switcher" className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
          Organização
        </label>
        <div className="relative">
          <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-brand-400" />
          <select
            id="tenant-switcher"
            value={activeTenant?.id ?? ''}
            onChange={(event) => switchTenant(event.target.value)}
            disabled={tenants.length === 0}
            className="h-11 w-full appearance-none rounded-xl border border-white/10 bg-white/5 pl-10 pr-9 text-sm font-semibold text-white disabled:opacity-60"
          >
            {tenants.length === 0 ? <option value="">Sem organização</option> : null}
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id} className="bg-slate-950">
                {tenant.name}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5" aria-label="Navegação da aplicação">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">{group.label}</p>
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/app'}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                      isActive
                        ? 'bg-brand-500 text-white shadow-lg shadow-brand-950/30'
                        : 'text-slate-400 hover:bg-white/5 hover:text-white',
                    )
                  }
                >
                  <item.icon className="size-[18px]" aria-hidden="true" />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}

        {profile?.is_platform_admin ? (
          <div>
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600">Plataforma</p>
            <NavLink
              to="/app/admin"
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                  isActive ? 'bg-white text-slate-950' : 'text-slate-400 hover:bg-white/5 hover:text-white',
                )
              }
            >
              <Settings className="size-[18px]" /> Super Admin
            </NavLink>
          </div>
        ) : null}
      </nav>

      <div className="border-t border-white/10 p-3">
        <NavLink
          to="/app/definicoes"
          className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <Settings className="size-[18px]" /> Definições
        </NavLink>
        <button
          type="button"
          onClick={handleSignOut}
          className="mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-400 transition hover:bg-white/5 hover:text-white"
        >
          <LogOut className="size-[18px]" /> Terminar sessão
        </button>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 lg:block">{sidebar}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-slate-950/55 backdrop-blur-sm" onClick={() => setMobileOpen(false)} aria-label="Fechar menu" />
          <aside className="relative h-full w-[min(19rem,88vw)] shadow-2xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-72">
        <header className="sticky top-0 z-30 flex h-18 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/90 sm:px-6">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Abrir menu">
              <Menu className="size-5" />
            </Button>
            <div>
              <p className="hidden text-xs font-medium text-slate-400 sm:block">Organização</p>
              <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{activeTenant?.name ?? 'Escolha uma organização'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDarkMode((value) => !value)}
              aria-label={darkMode ? 'Ativar tema claro' : 'Ativar tema escuro'}
            >
              {darkMode ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </Button>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-3 dark:border-slate-800 dark:bg-slate-900">
              <span className="grid size-8 place-items-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                {initials(profile?.full_name ?? 'Utilizador')}
              </span>
              <div className="hidden sm:block">
                <p className="max-w-32 truncate text-xs font-bold text-slate-900 dark:text-white">{profile?.full_name ?? 'Utilizador'}</p>
                <p className="text-[10px] text-slate-400">{profile?.is_platform_admin ? 'Super Admin' : 'Colaborador'}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">{children ?? <Outlet />}</main>
      </div>
    </div>
  )
}
