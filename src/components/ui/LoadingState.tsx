import { LoaderCircle } from 'lucide-react'

export function LoadingState({ label = 'A carregar…' }: { label?: string }) {
  return (
    <div className="flex min-h-52 items-center justify-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400">
      <LoaderCircle className="size-5 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function InlineLoader({ label = 'A carregar…' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-500">
      <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      {label}
    </span>
  )
}
