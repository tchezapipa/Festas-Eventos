import { Database, ExternalLink } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '../ui/Button'

export function ConfigurationRequired() {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl items-center px-4 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-card dark:border-slate-800 dark:bg-slate-950 sm:p-12">
        <span className="grid size-14 place-items-center rounded-2xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
          <Database className="size-7" />
        </span>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-brand-600 dark:text-brand-400">Configuração necessária</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 dark:text-white">Ligue a aplicação ao Supabase</h1>
        <p className="mt-4 max-w-2xl leading-7 text-slate-600 dark:text-slate-300">
          A interface está preparada, mas nenhuma autenticação ou operação de base de dados será simulada. Configure as variáveis públicas do projeto para ativar o ambiente real.
        </p>
        <ol className="mt-7 space-y-3 rounded-2xl bg-slate-50 p-5 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-200">
          <li><strong>1.</strong> Copie <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-800">.env.example</code> para <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-800">.env</code>.</li>
          <li><strong>2.</strong> Preencha <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-800">VITE_SUPABASE_URL</code> e <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-800">VITE_SUPABASE_ANON_KEY</code>.</li>
          <li><strong>3.</strong> Aplique as migrations em <code className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-800">supabase/migrations</code>.</li>
          <li><strong>4.</strong> Reinicie o servidor de desenvolvimento.</li>
        </ol>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/">
            <Button variant="outline">Voltar à página pública</Button>
          </Link>
          <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">
            <Button>
              Abrir Supabase <ExternalLink className="size-4" />
            </Button>
          </a>
        </div>
      </div>
    </div>
  )
}
