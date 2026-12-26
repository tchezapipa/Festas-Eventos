import { BarChart3, CalendarClock, Mail, Megaphone } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '../../lib/cn'

const tabs = [
  { label: 'Visão geral', to: '/app/marketing', icon: BarChart3, end: true },
  { label: 'Campanhas', to: '/app/marketing/campanhas', icon: Megaphone },
  { label: 'Email', to: '/app/marketing/email', icon: Mail },
  { label: 'Redes sociais', to: '/app/marketing/social', icon: CalendarClock },
]

export function MarketingTabs() {
  return (
    <nav className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-950">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            cn(
              'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition',
              isActive
                ? 'bg-brand-600 text-white shadow-sm'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
            )
          }
        >
          <tab.icon className="size-4" aria-hidden="true" />
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
