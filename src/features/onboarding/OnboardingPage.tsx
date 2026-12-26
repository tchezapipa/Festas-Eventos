import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { slugify } from '../../lib/slug'
import { supabase } from '../../lib/supabase'
import { listPlans } from '../../services/billingService'
import { createTenant } from '../../services/tenantService'

const schema = z.object({
  name: z.string().trim().min(2, 'Indique o nome da organização.').max(140),
  slug: z
    .string()
    .trim()
    .min(2, 'O identificador deve ter pelo menos 2 caracteres.')
    .max(60)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use apenas letras minúsculas, números e hífenes.'),
  planKey: z.string().min(1, 'Escolha um plano.'),
})

type OnboardingValues = z.infer<typeof schema>

export function OnboardingPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { switchTenant, refresh } = useTenant()
  const [slugTouched, setSlugTouched] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', slug: '', planKey: 'starter' },
  })

  const name = watch('name')

  const plansQuery = useQuery({
    queryKey: ['subscription-plans'],
    enabled: Boolean(supabase),
    queryFn: listPlans,
  })

  const onSubmit = handleSubmit(async (values) => {
    setError(null)
    try {
      const tenant = await createTenant({ name: values.name, slug: values.slug, planKey: values.planKey })
      await queryClient.invalidateQueries()
      switchTenant(tenant.id)
      await refresh()
      toast.success(`Organização "${tenant.name}" criada com sucesso.`)
      navigate('/app', { replace: true })
    } catch (caught) {
      const message = getErrorMessage(caught)
      setError(message)
      toast.error(message)
    }
  })

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        eyebrow="Novo tenant"
        title="Crie a sua organização"
        description="Cada organização tem catálogo, salões, reservas, CRM e agentes de IA isolados. Pode criar mais de uma."
      />

      {plansQuery.isLoading ? <LoadingState label="A carregar planos…" /> : null}
      {plansQuery.isError ? (
        <ErrorState message={getErrorMessage(plansQuery.error)} onRetry={() => void plansQuery.refetch()} />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-5 text-brand-600" /> Dados da organização
          </CardTitle>
          <CardDescription>O identificador (slug) aparece no endereço público da sua loja.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={onSubmit} noValidate>
            <Input
              label="Nome da organização"
              placeholder="Festas da Ana"
              error={errors.name?.message}
              autoComplete="organization"
              {...register('name', {
                onChange: (event) => {
                  if (!slugTouched) setValue('slug', slugify(event.target.value), { shouldValidate: false })
                },
              })}
            />

            <Input
              label="Identificador público"
              placeholder="festas-da-ana"
              hint={slugify(name ?? '') ? `Página pública: /o/${slugify(name ?? '')}` : 'Gerado automaticamente a partir do nome.'}
              error={errors.slug?.message}
              {...register('slug', { onChange: () => setSlugTouched(true) })}
            />

            <Select label="Plano inicial" error={errors.planKey?.message} {...register('planKey')}>
              {(plansQuery.data ?? []).length === 0 ? (
                <option value="starter">Starter</option>
              ) : (
                plansQuery.data!.map((plan) => (
                  <option key={plan.key} value={plan.key}>
                    {plan.name} — {plan.monthly_price_cents / 100} AOA/mês
                  </option>
                ))
              )}
            </Select>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <strong className="font-bold">Erro:</strong> {error}
              </div>
            ) : null}

            <div className="flex justify-end">
              <Button type="submit" size="lg" loading={isSubmitting} disabled={!supabase}>
                <Sparkles className="size-4" /> Criar organização
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
