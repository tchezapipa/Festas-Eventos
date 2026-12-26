import { AlertTriangle, RefreshCw } from 'lucide-react'
import { Button } from './Button'

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-red-200 bg-red-50/60 p-8 text-center dark:border-red-900 dark:bg-red-950/30">
      <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300">
        <AlertTriangle className="size-6" aria-hidden="true" />
      </span>
      <h3 className="font-bold text-red-950 dark:text-red-100">Não foi possível concluir a operação</h3>
      <p className="mt-1 max-w-lg text-sm text-red-700/80 dark:text-red-300/80">{message}</p>
      {onRetry ? (
        <Button className="mt-5" variant="outline" onClick={onRetry}>
          <RefreshCw className="size-4" /> Tentar novamente
        </Button>
      ) : null}
    </div>
  )
}
