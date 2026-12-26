import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Edit3, Gift, Plus, Search, Trash2, UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatCurrency, formatDate } from '../../lib/format'
import {
  REFERRAL_STATUSES,
  REFERRAL_STATUS_LABELS,
  REWARD_STATUS_LABELS,
  canConvertReferral,
  type ReferralStatusValue,
  type RewardStatusValue,
} from '../../lib/referrals'
import { supabase } from '../../lib/supabase'
import {
  convertReferral,
  createReferral,
  deleteReferral,
  listReferralRewards,
  listReferrals,
  setRewardStatus,
  updateReferral,
} from '../../services/referralService'
import type { Referral, ReferralReward } from '../../types/database'

const referralSchema = z.object({
  referredName: z.string().trim().min(2, 'Indique o nome do cliente indicado.').max(180),
  referredEmail: z.union([z.email('Email inválido.'), z.literal('')]).optional(),
  referredPhone: z.string().trim().max(40).optional(),
  rewardPercent: z.number().min(0, 'Mínimo 0%.').max(100, 'Máximo 100%.'),
  status: z.enum(REFERRAL_STATUSES),
  source: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(1000).optional(),
  expiresAt: z.string().optional(),
})

const conversionSchema = z.object({
  amount: z.number().positive('Indique o valor da recompensa.'),
  notes: z.string().trim().max(500).optional(),
})

type ReferralFormValues = z.infer<typeof referralSchema>
type ConversionValues = z.infer<typeof conversionSchema>

const statusVariant: Record<string, 'neutral' | 'success' | 'warning' | 'danger' | 'info'> = {
  pending: 'neutral',
  registered: 'info',
  qualified: 'info',
  converted: 'success',
  rewarded: 'success',
  expired: 'neutral',
  cancelled: 'danger',
  approved: 'info',
  paid: 'success',
}

export function ReferralsPage() {
  const { activeTenant, hasPermission } = useTenant()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Referral | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Referral | null>(null)
  const [conversionTarget, setConversionTarget] = useState<Referral | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const canManage = hasPermission('referrals.manage')
  const enabled = Boolean(supabase && activeTenant && canManage)

  const referralsQuery = useQuery({
    queryKey: ['tenant-referrals', activeTenant?.id],
    enabled,
    queryFn: async () => listReferrals(activeTenant!.id),
  })

  const rewardsQuery = useQuery({
    queryKey: ['tenant-referral-rewards', activeTenant?.id],
    enabled,
    queryFn: async () => listReferralRewards(activeTenant!.id),
  })

  const referralForm = useForm<ReferralFormValues>({
    resolver: zodResolver(referralSchema),
    defaultValues: {
      referredName: '',
      referredEmail: '',
      referredPhone: '',
      rewardPercent: 5,
      status: 'pending',
      source: '',
      notes: '',
      expiresAt: '',
    },
  })

  const conversionForm = useForm<ConversionValues>({
    resolver: zodResolver(conversionSchema),
    defaultValues: { amount: undefined, notes: '' },
  })

  const saveMutation = useMutation({
    mutationFn: async (values: ReferralFormValues) => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      if (editing) {
        await updateReferral(editing.id, {
          referredName: values.referredName,
          referredEmail: values.referredEmail || null,
          referredPhone: values.referredPhone || null,
          rewardPercent: values.rewardPercent,
          status: values.status,
          source: values.source || null,
          notes: values.notes || null,
          expiresAt: values.expiresAt || null,
        })
      } else {
        await createReferral({
          tenantId: activeTenant.id,
          referredName: values.referredName,
          referredEmail: values.referredEmail,
          referredPhone: values.referredPhone,
          rewardPercent: values.rewardPercent,
          source: values.source,
          notes: values.notes,
          expiresAt: values.expiresAt || undefined,
        })
      }
    },
    onSuccess: async () => {
      toast.success(editing ? 'Indicação atualizada.' : 'Indicação registada.')
      setModalOpen(false)
      setEditing(null)
      setActionError(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-referrals'] })
    },
    onError: (error) => {
      const message = getErrorMessage(error)
      setActionError(message)
      toast.error(message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (referral: Referral) => deleteReferral(referral.id),
    onSuccess: async () => {
      toast.success('Indicação eliminada.')
      setDeleteTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-referrals'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const convertMutation = useMutation({
    mutationFn: async (values: ConversionValues) => {
      if (!conversionTarget) throw new Error('Nenhuma indicação selecionada.')
      const rewardId = await convertReferral({
        referralId: conversionTarget.id,
        amountCents: Math.round(values.amount * 100),
        notes: values.notes,
      })
      return rewardId
    },
    onSuccess: async () => {
      toast.success('Indicação convertida e recompensa criada (pendente).')
      setConversionTarget(null)
      conversionForm.reset({ amount: undefined, notes: '' })
      setActionError(null)
      await queryClient.invalidateQueries({ queryKey: ['tenant-referrals'] })
      await queryClient.invalidateQueries({ queryKey: ['tenant-referral-rewards'] })
    },
    onError: (error) => {
      const message = getErrorMessage(error)
      setActionError(message)
      toast.error(message)
    },
  })

  const rewardMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: RewardStatusValue }) => setRewardStatus(id, status),
    onSuccess: async () => {
      toast.success('Estado da recompensa atualizado.')
      await queryClient.invalidateQueries({ queryKey: ['tenant-referral-rewards'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const openCreate = () => {
    setEditing(null)
    referralForm.reset({
      referredName: '',
      referredEmail: '',
      referredPhone: '',
      rewardPercent: 5,
      status: 'pending',
      source: '',
      notes: '',
      expiresAt: '',
    })
    setModalOpen(true)
  }

  const openEdit = (referral: Referral) => {
    setEditing(referral)
    referralForm.reset({
      referredName: referral.referred_name,
      referredEmail: referral.referred_email ?? '',
      referredPhone: referral.referred_phone ?? '',
      rewardPercent: Number(referral.reward_percent),
      status: referral.status as ReferralStatusValue,
      source: referral.source ?? '',
      notes: referral.notes ?? '',
      expiresAt: referral.expires_at ? referral.expires_at.slice(0, 10) : '',
    })
    setModalOpen(true)
  }

  const filteredReferrals = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase('pt')
    const rows = referralsQuery.data ?? []
    if (!normalized) return rows
    return rows.filter((referral) =>
      [referral.code, referral.referred_name, referral.referred_email, referral.source]
        .some((value) => value?.toLocaleLowerCase('pt').includes(normalized)),
    )
  }, [referralsQuery.data, search])

  const metrics = useMemo(() => {
    const rows = referralsQuery.data ?? []
    const rewards = rewardsQuery.data ?? []
    return {
      total: rows.length,
      converted: rows.filter((row) => row.status === 'converted' || row.status === 'rewarded').length,
      pendingRewards: rewards.filter((row) => row.status === 'pending').length,
      paidCents: rewards.filter((row) => row.status === 'paid').reduce((total, row) => total + (row.amount_cents ?? 0), 0),
    }
  }, [referralsQuery.data, rewardsQuery.data])

  const referralColumns: DataTableColumn<Referral>[] = [
    {
      key: 'code',
      header: 'Código',
      cell: (referral) => (
        <div>
          <p className="font-mono text-sm font-bold text-brand-700 dark:text-brand-300">{referral.code}</p>
          <p className="text-xs text-slate-500">{referral.source || 'Sem origem'}</p>
        </div>
      ),
    },
    {
      key: 'referred',
      header: 'Indicado',
      cell: (referral) => (
        <div>
          <p className="font-semibold text-slate-950 dark:text-white">{referral.referred_name}</p>
          <p className="text-xs text-slate-500">{referral.referred_email || referral.referred_phone || '—'}</p>
        </div>
      ),
    },
    { key: 'reward', header: 'Recompensa', cell: (referral) => `${Number(referral.reward_percent)}%` },
    {
      key: 'status',
      header: 'Estado',
      cell: (referral) => (
        <Badge variant={statusVariant[referral.status] ?? 'neutral'}>
          {REFERRAL_STATUS_LABELS[referral.status as ReferralStatusValue] ?? referral.status}
        </Badge>
      ),
    },
    { key: 'created', header: 'Criada em', cell: (referral) => formatDate(referral.created_at) },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      cell: (referral) => (
        <div className="flex justify-end gap-1">
          {canConvertReferral(referral.status as ReferralStatusValue) ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setConversionTarget(referral)
                conversionForm.reset({ amount: undefined, notes: '' })
              }}
            >
              Converter
            </Button>
          ) : null}
          <Button variant="ghost" size="icon" onClick={() => openEdit(referral)} aria-label={`Editar ${referral.code}`}>
            <Edit3 className="size-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-red-600"
            onClick={() => setDeleteTarget(referral)}
            aria-label={`Eliminar ${referral.code}`}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      ),
    },
  ]

  const rewardColumns: DataTableColumn<ReferralReward>[] = [
    { key: 'referral', header: 'Indicação', cell: (reward) => reward.referral_id.slice(0, 8) },
    { key: 'amount', header: 'Valor', cell: (reward) => formatCurrency((reward.amount_cents ?? 0) / 100) },
    {
      key: 'status',
      header: 'Estado',
      cell: (reward) => (
        <Badge variant={statusVariant[reward.status] ?? 'neutral'}>
          {REWARD_STATUS_LABELS[reward.status as RewardStatusValue] ?? reward.status}
        </Badge>
      ),
    },
    { key: 'created', header: 'Criada em', cell: (reward) => formatDate(reward.created_at) },
    {
      key: 'actions',
      header: 'Ações',
      className: 'text-right',
      cell: (reward) => (
        <div className="flex justify-end gap-1">
          {reward.status === 'pending' ? (
            <Button size="sm" variant="outline" onClick={() => rewardMutation.mutate({ id: reward.id, status: 'approved' })}>
              Aprovar
            </Button>
          ) : null}
          {reward.status === 'approved' ? (
            <Button size="sm" onClick={() => rewardMutation.mutate({ id: reward.id, status: 'paid' })}>
              Marcar paga
            </Button>
          ) : null}
          {reward.status === 'pending' || reward.status === 'approved' ? (
            <Button size="sm" variant="ghost" className="text-red-600" onClick={() => rewardMutation.mutate({ id: reward.id, status: 'cancelled' })}>
              Cancelar
            </Button>
          ) : null}
        </div>
      ),
    },
  ]

  if (!canManage) {
    return (
      <EmptyState
        icon={Gift}
        title="Acesso restrito"
        description="O seu perfil não possui a permissão referrals.manage para gerir indicações."
      />
    )
  }

  if (referralsQuery.isLoading || rewardsQuery.isLoading) return <LoadingState label="A carregar indicações…" />
  const firstError = referralsQuery.error ?? rewardsQuery.error
  if (firstError) {
    return <ErrorState message={getErrorMessage(firstError)} onRetry={() => void referralsQuery.refetch()} />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Crescimento"
        title="Programa de indicações"
        description="Registe quem indica, acompanhe o funil e pague recompensas apenas após aprovação. Cada indicação gera um código único por organização."
        actions={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Nova indicação</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: 'Indicações', value: String(metrics.total) },
          { label: 'Convertidas', value: String(metrics.converted) },
          { label: 'Recompensas pendentes', value: String(metrics.pendingRewards) },
          { label: 'Recompensas pagas', value: formatCurrency(metrics.paidCents / 100) },
        ].map((item) => (
          <Card key={item.label} className="p-5">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{item.label}</p>
            <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">{item.value}</p>
          </Card>
        ))}
      </div>

      {actionError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong className="font-bold">Erro:</strong> {actionError}
        </div>
      ) : null}

      <Card className="p-4">
        <div className="relative max-w-lg">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
          <Input
            aria-label="Pesquisar indicações"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Pesquisar código, nome, email ou origem"
            className="pl-10"
          />
        </div>
      </Card>

      {filteredReferrals.length === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="Nenhuma indicação registada"
          description="Crie a primeira indicação para começar a acompanhar o funil."
          action={<Button onClick={openCreate} disabled={!activeTenant}><Plus className="size-4" /> Criar indicação</Button>}
        />
      ) : (
        <DataTable columns={referralColumns} rows={filteredReferrals} rowKey={(referral) => referral.id} />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recompensas</CardTitle>
        </CardHeader>
        <CardContent>
          {(rewardsQuery.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Ainda não existem recompensas. Converta uma indicação para gerar a primeira.</p>
          ) : (
            <DataTable columns={rewardColumns} rows={rewardsQuery.data ?? []} rowKey={(reward) => reward.id} />
          )}
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Editar indicação' : 'Nova indicação'}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancelar</Button>
            <Button type="submit" form="referral-form" loading={saveMutation.isPending}>{editing ? 'Guardar' : 'Registar'}</Button>
          </>
        }
      >
        <form id="referral-form" className="space-y-5" onSubmit={referralForm.handleSubmit((values) => saveMutation.mutate(values))} noValidate>
          <Input label="Nome do indicado" error={referralForm.formState.errors.referredName?.message} {...referralForm.register('referredName')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Email" type="email" error={referralForm.formState.errors.referredEmail?.message} {...referralForm.register('referredEmail')} />
            <Input label="Telefone / WhatsApp" error={referralForm.formState.errors.referredPhone?.message} {...referralForm.register('referredPhone')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Recompensa (%)"
              type="number"
              min="0"
              max="100"
              step="0.5"
              error={referralForm.formState.errors.rewardPercent?.message}
              {...referralForm.register('rewardPercent', { setValueAs: (value) => Number(value) })}
            />
            <Select label="Estado" error={referralForm.formState.errors.status?.message} {...referralForm.register('status')}>
              {REFERRAL_STATUSES.map((status) => (
                <option key={status} value={status}>{REFERRAL_STATUS_LABELS[status]}</option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Origem" placeholder="Cliente, WhatsApp, equipa…" error={referralForm.formState.errors.source?.message} {...referralForm.register('source')} />
            <Input label="Expira em" type="date" error={referralForm.formState.errors.expiresAt?.message} {...referralForm.register('expiresAt')} />
          </div>
          <Textarea label="Notas" rows={3} error={referralForm.formState.errors.notes?.message} {...referralForm.register('notes')} />
        </form>
      </Modal>

      <Modal
        open={Boolean(conversionTarget)}
        onClose={() => setConversionTarget(null)}
        title="Converter indicação"
        footer={
          <>
            <Button variant="outline" onClick={() => setConversionTarget(null)}>Cancelar</Button>
            <Button type="submit" form="conversion-form" loading={convertMutation.isPending}>Converter e criar recompensa</Button>
          </>
        }
      >
        <form id="conversion-form" className="space-y-5" onSubmit={conversionForm.handleSubmit((values) => convertMutation.mutate(values))} noValidate>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Indicação <strong className="font-mono">{conversionTarget?.code}</strong> — {conversionTarget?.referred_name}
          </p>
          <Input
            label="Valor da recompensa (AOA)"
            type="number"
            min="0.01"
            step="0.01"
            error={conversionForm.formState.errors.amount?.message}
            {...conversionForm.register('amount', { setValueAs: (value) => (value === '' ? undefined : Number(value)) })}
          />
          <Textarea label="Notas" rows={2} error={conversionForm.formState.errors.notes?.message} {...conversionForm.register('notes')} />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            A recompensa é criada como <strong>pendente</strong>; o pagamento exige aprovação humana.
          </p>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Eliminar indicação"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancelar</Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget)}>
              Eliminar definitivamente
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Confirmar a eliminação da indicação <strong className="font-mono">{deleteTarget?.code}</strong>?
        </p>
      </Modal>
    </div>
  )
}
