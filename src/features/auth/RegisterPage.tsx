import { zodResolver } from '@hookform/resolvers/zod'
import { CheckCircle2, Sparkles } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { getErrorMessage } from '../../lib/errors'

const schema = z.object({
  fullName: z.string().trim().min(2, 'Indique o seu nome completo.').max(120),
  email: z.email('Introduza um email válido.'),
  password: z
    .string()
    .min(8, 'Use pelo menos 8 caracteres.')
    .regex(/[A-Z]/, 'Inclua pelo menos uma letra maiúscula.')
    .regex(/[0-9]/, 'Inclua pelo menos um número.'),
  confirmPassword: z.string(),
}).refine((values) => values.password === values.confirmPassword, {
  message: 'As palavras-passe não coincidem.',
  path: ['confirmPassword'],
})

type RegisterValues = z.infer<typeof schema>

export function RegisterPage() {
  const { signUp, configured } = useAuth()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  })

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await signUp({
        email: values.email,
        password: values.password,
        fullName: values.fullName,
      })

      if (result.requiresEmailConfirmation) {
        toast.success('Conta criada. Confirme o email para continuar.')
        navigate('/entrar', { replace: true })
      } else {
        toast.success('Conta criada. Complete a configuração da sua organização.')
        navigate('/app/nova-organizacao', { replace: true })
      }
    } catch (error) {
      toast.error(getErrorMessage(error))
    }
  })

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-card dark:border-slate-800 dark:bg-slate-950 sm:p-9">
        <Link to="/" className="inline-flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-600 text-white">
            <Sparkles className="size-5" />
          </span>
          <span className="font-black tracking-tight">EVENTOS HUB</span>
        </Link>

        <p className="mt-8 text-xs font-bold uppercase tracking-[0.2em] text-brand-600 dark:text-brand-400">Conta de fornecedor</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950 dark:text-white">Crie a sua operação</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">A organização e os dados comerciais são criados no passo seguinte.</p>

        {!configured ? (
          <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            Configure o Supabase antes de criar contas reais.
          </div>
        ) : null}

        <form className="mt-7 space-y-5" onSubmit={onSubmit} noValidate>
          <Input label="Nome completo" autoComplete="name" placeholder="Ana Miguel" error={errors.fullName?.message} {...register('fullName')} />
          <Input label="Email profissional" type="email" autoComplete="email" placeholder="ana@empresa.ao" error={errors.email?.message} {...register('email')} />
          <Input label="Palavra-passe" type="password" autoComplete="new-password" error={errors.password?.message} {...register('password')} />
          <Input label="Confirmar palavra-passe" type="password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />

          <Button type="submit" className="w-full" size="lg" loading={isSubmitting} disabled={!configured}>
            Criar conta
          </Button>
        </form>

        <div className="mt-6 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500 dark:bg-slate-900 dark:text-slate-400">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
          Ao criar a conta aceita a política de privacidade e os requisitos de consentimento para comunicações.
        </div>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Já tem conta?{' '}
          <Link to="/entrar" className="font-bold text-brand-700 hover:underline dark:text-brand-400">Entrar</Link>
        </p>
      </div>
    </div>
  )
}
