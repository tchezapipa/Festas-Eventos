import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Building2, Palette, Save, Settings } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { PageHeader } from '../../components/ui/PageHeader'
import { useTenant } from '../../contexts/TenantContext'
import { ANGOLA_PROVINCES } from '../../lib/constants'
import { getErrorMessage } from '../../lib/errors'
import { requireSupabase, supabase } from '../../lib/supabase'
import type { Tenant, TenantSettings } from '../../types/database'

const settingsSchema = z.object({
  name: z.string().trim().min(2, 'Indique o nome da organização.').max(140),
  contactEmail: z.union([z.email('Email inválido.'), z.literal('')]).optional(),
  contactPhone: z.string().trim().max(40).optional(),
  whatsappNumber: z.string().trim().max(40).optional(),
  primaryColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Use uma cor hexadecimal (#RRGGBB).'),
  countryCode: z.string().trim().min(2).max(2),
  currency: z.string().trim().min(3).max(3),
  timezone: z.string().trim().min(3).max(60),
})

type SettingsFormValues = z.infer<typeof settingsSchema>

export function SettingsPage() {
  const { activeTenant, activeMembership, hasPermission } = useTenant()
  const queryClient = useQueryClient()
  const [actionError, setActionError] = useState<string | null>(null)

  const canManage = hasPermission('tenant.manage')

  const tenantQuery = useQuery({
    queryKey: ['tenant-details', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('tenants')
        .select('*')
        .eq('id', activeTenant!.id)
        .single()
      if (error) throw error
      return data as Tenant
    },
  })

  const settingsQuery = useQuery({
    queryKey: ['tenant-settings-details', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('tenant_settings')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .maybeSingle()
      if (error) throw error
      return (data ?? null) as TenantSettings | null
    },
  })

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    values: tenantQuery.data
      ? {
          name: tenantQuery.data.name,
          contactEmail: tenantQuery.data.contact_email ?? '',
          contactPhone: tenantQuery.data.contact_phone ?? '',
          whatsappNumber: tenantQuery.data.whatsapp_number ?? '',
          primaryColor: tenantQuery.data.primary_color || '#f97316',
          countryCode: tenantQuery.data.country_code || 'AO',
          currency: tenantQuery.data.currency || 'AOA',
          timezone: tenantQuery.data.timezone || 'Africa/Luanda',
        }
      : undefined,
    defaultValues: {
      name: '',
      contactEmail: '',
      contactPhone: '',
      whatsappNumber: '',
      primaryColor: '#f97316',
      countryCode: 'AO',
      currency: 'AOA',
      timezone: 'Africa/Luanda',
    },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: SettingsFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      const { error } = await requireSupabase()
        .from('tenants')
        .update({
          name: values.name,
          contact_email: values.contactEmail || null,
          contact_phone: values.contactPhone || null,
          whatsapp_number: values.whatsappNumber || null,
          primary_color: values.primaryColor,
          country_code: values.countryCode.toUpperCase(),
          currency: values.currency.toUpperCase(),
          timezone: values.timezone,
          updated_at: new Date().toISOString(),
        })
        .eq('id', activeTenant.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Definições da organização guardadas.')
      setActionError(null)
      reset(undefined, { keepValues: true })
      await queryClient.invalidateQueries({ queryKey: ['tenant-details'] })
      await queryClient.invalidateQueries({ queryKey: ['tenants'] })
    },
    onError: (error) => {
      const message = getErrorMessage(error)
      setActionError(message)
      toast.error(message)
    },
  })

  if (!activeTenant) {
    return (
      <EmptyState
        icon={Building2}
        title="Nenhuma organização ativa"
        description="Crie ou selecione uma organização para configurar as definições."
      />
    )
  }

  if (tenantQuery.isLoading || settingsQuery.isLoading) return <LoadingState label="A carregar definições…" />
  if (tenantQuery.isError) {
    return <ErrorState message={getErrorMessage(tenantQuery.error)} onRetry={() => void tenantQuery.refetch()} />
  }

  const limits = settingsQuery.data
  const limitRows = limits
    ? [
        { label: 'Utilizadores', value: limits.max_users },
        { label: 'Produtos', value: limits.max_products },
        { label: 'Reservas', value: limits.max_reservations },
        { label: 'Agentes de IA', value: limits.max_ai_agents },
        { label: 'Campanhas', value: limits.max_campaigns },
      ]
    : []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organização"
        title="Definições"
        description="Identidade, contactos e localização da organização. O plano e os limites são aplicados pelo RLS e pelas Edge Functions."
        actions={<Badge variant="brand">{activeMembership ? `Papel ${activeMembership.role_id.slice(0, 8)}` : 'Sem associação'}</Badge>}
      />

      {!canManage ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          O seu perfil não possui a permissão <strong>tenant.manage</strong>; os campos estão em leitura.
        </div>
      ) : null}

      {actionError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong className="font-bold">Erro:</strong> {actionError}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Settings className="size-5 text-brand-600" /> Dados da organização</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleSubmit((values) => saveMutation.mutate(values))} noValidate>
              <Input label="Nome" error={errors.name?.message} disabled={!canManage} {...register('name')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Email de contacto" type="email" error={errors.contactEmail?.message} disabled={!canManage} {...register('contactEmail')} />
                <Input label="Telefone" error={errors.contactPhone?.message} disabled={!canManage} {...register('contactPhone')} />
              </div>
              <Input label="WhatsApp" error={errors.whatsappNumber?.message} disabled={!canManage} placeholder="+244 ..." {...register('whatsappNumber')} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Cor principal" error={errors.primaryColor?.message} disabled={!canManage} placeholder="#f97316" {...register('primaryColor')} />
                <Input label="País (ISO)" error={errors.countryCode?.message} disabled={!canManage} {...register('countryCode')} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Moeda" error={errors.currency?.message} disabled={!canManage} {...register('currency')} />
                <Input label="Fuso horário" error={errors.timezone?.message} disabled={!canManage} {...register('timezone')} />
              </div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {ANGOLA_PROVINCES.length} províncias suportadas para pesquisa de salões e produtos.
                </p>
                <Button type="submit" loading={isSubmitting || saveMutation.isPending} disabled={!canManage || !isDirty}>
                  <Save className="size-4" /> Guardar definições
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Palette className="size-5 text-brand-600" /> Plano atual</CardTitle>
            </CardHeader>
            <CardContent>
              <Badge variant="success">{limits?.plan_key ?? '—'}</Badge>
              <div className="mt-4 space-y-2">
                {limitRows.length === 0 ? (
                  <p className="text-sm text-slate-500">Sem limites configurados.</p>
                ) : (
                  limitRows.map((row) => (
                    <div key={row.label} className="flex items-center justify-between text-sm">
                      <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
                      <span className="font-semibold text-slate-950 dark:text-white">{row.value}</span>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Identificadores</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">Slug</span>
                <span className="font-mono text-xs font-semibold text-slate-950 dark:text-white">/{tenantQuery.data?.slug}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-500 dark:text-slate-400">ID</span>
                <span className="font-mono text-[10px] text-slate-400">{tenantQuery.data?.id}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
