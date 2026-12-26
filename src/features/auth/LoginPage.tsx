import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { getErrorMessage } from '../../lib/errors'

const schema = z.object({
  email: z.email('Introduza um email válido.'),
  password: z.string().min(8, 'A palavra-passe deve ter pelo menos 8 caracteres.'),
})

type LoginValues = z.infer<typeof schema>

export function LoginPage() {
  const { signIn, user, configured } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [showPassword, setShowPassword] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  })

  useEffect(() => {
    if (user) navigate('/app', { replace: true })
  }, [user, navigate])

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null)
    try {
      await signIn(values.email, values.password)
      toast.success('Sessão iniciada com sucesso.')
      const destination = (location.state as { from?: string } | null)?.from ?? '/app'
      navigate(destination, { replace: true })
    } catch (error) {
      const message = getErrorMessage(error)
      setSubmitError(message)
      toast.error(message)
    }
  })

  return (
    <div className="grid min-h-screen bg-white dark:bg-slate-950 lg:grid-cols-2">
      <div className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-16">
        <Link to="/" className="inline-flex w-fit items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-white">
            <Sparkles className="size-5" />
          </span>
          <span className="font-black tracking-tight">EVENTOS HUB</span>
        </Link>

        <div className="mx-auto my-auto w-full max-w-md py-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600 dark:text-brand-400">Bem-vindo de volta</p>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white">Aceda ao seu painel</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">Use as credenciais associated à sua organização.</p>

          {!configured ? (
            <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              O Supabase ainda não está configurado. Copie <code>.env.example</code> para <code>.env</code> e reinicie o servidor.
            </div>
          ) : null}

          <form className="mt-8 space-y-5" onSubmit={onSubmit} noValidate>
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="nome@empresa.ao"
              error={errors.email?.message}
              {...register('email')}
            />
            <div className="relative">
              <Input
                label="Palavra-passe"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                error={errors.password?.message}
                className="pr-11"
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-3 top-[2.15rem] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>

            {submitError ? <p role="alert" className="text-sm font-medium text-red-600">{submitError}</p> : null}

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting} disabled={!configured}>
              Entrar <ArrowRight className="size-4" />
            </Button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-500 dark:text-slate-400">
            Ainda não tem conta?{' '}
            <Link to="/criar-conta" className="font-bold text-brand-700 hover:underline dark:text-brand-400">
              Criar conta de fornecedor
            </Link>
          </p>
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-slate-950 lg:block">
        <div className="surface-grid absolute inset-0 opacity-20" />
        <div className="absolute -right-24 top-20 size-96 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="absolute -left-20 bottom-10 size-80 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="relative flex h-full flex-col justify-end p-16 text-white">
          <div className="mb-auto">
            <span className="grid size-14 place-items-center rounded-2xl border border-white/10 bg-white/10">
              <LockKeyhole className="size-6 text-brand-400" />
            </span>
          </div>
          <blockquote className="text-balance max-w-xl text-3xl font-bold leading-tight tracking-tight">
            “Cada empresa mantém a sua loja, os seus clientes e as suas operações — com isolamento aplicado no banco de dados.”
          </blockquote>
          <p className="mt-5 text-sm text-slate-400">Princípio central de arquitetura do EVENTOS HUB</p>
        </div>
      </div>
    </div>
  )
}
