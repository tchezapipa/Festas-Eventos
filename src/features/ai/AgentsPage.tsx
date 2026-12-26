import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bot, CheckCircle2, CirclePause, Clock3, Plus, ShieldCheck, TriangleAlert, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { Input } from '../../components/ui/Input'
import { LoadingState } from '../../components/ui/LoadingState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { Textarea } from '../../components/ui/Textarea'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { getErrorMessage } from '../../lib/errors'
import { formatDateTime } from '../../lib/format'
import { requireSupabase, supabase } from '../../lib/supabase'
import { approveAgentTask, createAgentTask } from '../../services/aiService'
import type { AiAgent, AiApproval, AiTask } from '../../types/database'

export function AgentsPage() {
  const { activeTenant } = useTenant()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [agentId, setAgentId] = useState('')
  const [objective, setObjective] = useState('')
  const [priority, setPriority] = useState('5')

  const agentsQuery = useQuery({
    queryKey: ['tenant-ai-agents', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('ai_agents')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('name')
      if (error) throw error
      return (data ?? []) as AiAgent[]
    },
  })

  const tasksQuery = useQuery({
    queryKey: ['tenant-ai-tasks', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('ai_tasks')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) throw error
      return (data ?? []) as AiTask[]
    },
  })

  const approvalsQuery = useQuery({
    queryKey: ['tenant-ai-approvals', activeTenant?.id],
    enabled: Boolean(supabase && activeTenant),
    queryFn: async () => {
      const { data, error } = await requireSupabase()
        .from('ai_approvals')
        .select('*')
        .eq('tenant_id', activeTenant!.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as AiApproval[]
    },
  })

  const toggleAgent = useMutation({
    mutationFn: async (agent: AiAgent) => {
      const { error } = await requireSupabase()
        .from('ai_agents')
        .update({ is_active: !agent.is_active, status: agent.is_active ? 'paused' : 'active' })
        .eq('id', agent.id)
      if (error) throw error
    },
    onSuccess: async () => {
      toast.success('Estado do agente atualizado.')
      await queryClient.invalidateQueries({ queryKey: ['tenant-ai-agents'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const createTask = useMutation({
    mutationFn: async () => {
      if (!activeTenant) throw new Error('Nenhuma organização selecionada.')
      if (!agentId) throw new Error('Selecione um agente.')
      if (!objective.trim()) throw new Error('Descreva o objetivo da tarefa.')
      const agent = (agentsQuery.data ?? []).find((item) => item.id === agentId)
      if (!agent) throw new Error('Agente inválido.')

      await createAgentTask({
        tenantId: activeTenant.id,
        agentCode: agent.code,
        objective,
        priority: Number(priority),
        requestedBy: user?.id,
      })
    },
    onSuccess: async () => {
      toast.success('Tarefa criada e enviada ao orquestrador.')
      setTaskModalOpen(false)
      setObjective('')
      await queryClient.invalidateQueries({ queryKey: ['tenant-ai-tasks'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const reviewApproval = useMutation({
    mutationFn: async ({ approval, decision }: { approval: AiApproval; decision: 'approved' | 'rejected' }) => {
      if (!approval.task_id) throw new Error('A aprovação não tem tarefa associada.')
      if (decision === 'approved') await approveAgentTask(approval.task_id, user?.id ?? '')
      else {
        const { error } = await requireSupabase()
          .from('ai_approvals')
          .update({ status: 'rejected', reviewed_by: user?.id ?? null, reviewed_at: new Date().toISOString() })
          .eq('id', approval.id)
        if (error) throw error
      }
    },
    onSuccess: async () => {
      toast.success('Decisão registada.')
      await queryClient.invalidateQueries({ queryKey: ['tenant-ai-approvals'] })
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  })

  const metrics = useMemo(() => {
    const tasks = tasksQuery.data ?? []
    return {
      active: (agentsQuery.data ?? []).filter((agent) => agent.is_active).length,
      paused: (agentsQuery.data ?? []).filter((agent) => !agent.is_active).length,
      running: tasks.filter((task) => task.status === 'running' || task.status === 'pending').length,
      completed: tasks.filter((task) => task.status === 'completed').length,
      failed: tasks.filter((task) => task.status === 'failed').length,
      approvals: approvalsQuery.data?.length ?? 0,
    }
  }, [agentsQuery.data, tasksQuery.data, approvalsQuery.data])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inteligência artificial"
        title="Equipa de agentes"
        description="Coordene tarefas, limites e aprovações. Agentes apenas executam ferramentas autorizadas e dados do tenant ativo."
        actions={<Button onClick={() => setTaskModalOpen(true)} disabled={!activeTenant}><Plus className="size-4" /> Nova tarefa</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
        {[
          ['Agentes ativos', metrics.active],
          ['Pausados', metrics.paused],
          ['Em execução/fila', metrics.running],
          ['Concluídas', metrics.completed],
          ['Falhadas', metrics.failed],
          ['Aprovações', metrics.approvals],
        ].map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-xs font-semibold text-slate-400">{label}</p>
            <p className="mt-2 text-2xl font-black text-slate-950 dark:text-white">{value}</p>
          </Card>
        ))}
      </div>

      {agentsQuery.isLoading ? <LoadingState label="A carregar os agentes…" /> : null}
      {agentsQuery.isError ? <ErrorState message={getErrorMessage(agentsQuery.error)} onRetry={() => void agentsQuery.refetch()} /> : null}
      {!agentsQuery.isLoading && !agentsQuery.isError && (agentsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState icon={Bot} title="Nenhum agente configurado" description="Os agentes são provisionados pelo plano ou por um administrador através de uma migration controlada." />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(agentsQuery.data ?? []).map((agent) => (
          <Card key={agent.id} className="p-5">
            <div className="flex items-start justify-between gap-4">
              <span className="grid size-11 place-items-center rounded-2xl bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300"><Bot className="size-5" /></span>
              <Badge variant={agent.is_active ? 'success' : 'warning'}>{agent.is_active ? 'Ativo' : 'Pausado'}</Badge>
            </div>
            <h3 className="mt-4 font-bold text-slate-950 dark:text-white">{agent.name}</h3>
            <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500 dark:text-slate-400">{agent.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {(agent.allowed_tools ?? []).slice(0, 4).map((tool) => <Badge key={tool}>{tool}</Badge>)}
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
              <span className="text-xs text-slate-400">Limite: {agent.monthly_usage_limit ?? 'sem limite'}</span>
              <Button variant="outline" size="sm" loading={toggleAgent.isPending && toggleAgent.variables?.id === agent.id} onClick={() => toggleAgent.mutate(agent)}>
                {agent.is_active ? <CirclePause className="size-4" /> : <CheckCircle2 className="size-4" />}
                {agent.is_active ? 'Pausar' : 'Ativar'}
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        <Card>
          <CardHeader><CardTitle>Filas de tarefas</CardTitle></CardHeader>
          <CardContent className="pt-4">
            {tasksQuery.isLoading ? <LoadingState /> : null}
            {!tasksQuery.isLoading && (tasksQuery.data?.length ?? 0) === 0 ? <EmptyState icon={Clock3} title="Sem tarefas" description="Crie uma tarefa para um agente autorizado." /> : null}
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(tasksQuery.data ?? []).slice(0, 12).map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {typeof task.input === 'object' && task.input !== null && !Array.isArray(task.input)
                        ? String(task.input.objective ?? 'Tarefa de agente')
                        : 'Tarefa de agente'}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">{formatDateTime(task.created_at)} · prioridade {task.priority}</p>
                  </div>
                  <Badge variant={task.status === 'completed' ? 'success' : task.status === 'failed' ? 'danger' : task.status === 'awaiting_approval' ? 'warning' : 'info'}>{task.status}</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-brand-600" /> Aprovações pendentes</CardTitle></CardHeader>
          <CardContent className="pt-4">
            {approvalsQuery.isLoading ? <LoadingState /> : null}
            {!approvalsQuery.isLoading && (approvalsQuery.data?.length ?? 0) === 0 ? <EmptyState icon={CheckCircle2} title="Nada aguarda aprovação" description="Ações sensíveis aparecem aqui antes de serem executadas." /> : null}
            <div className="space-y-3">
              {(approvalsQuery.data ?? []).map((approval) => (
                <div key={approval.id} className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900 dark:bg-amber-950/30">
                  <div className="flex items-start gap-3">
                    <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-amber-950 dark:text-amber-100">{approval.action_type}</p>
                      <p className="mt-1 text-xs text-amber-800 dark:text-amber-200">{formatDateTime(approval.created_at)}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex gap-2">
                    <Button size="sm" loading={reviewApproval.isPending} onClick={() => reviewApproval.mutate({ approval, decision: 'approved' })}><CheckCircle2 className="size-4" /> Aprovar</Button>
                    <Button size="sm" variant="outline" onClick={() => reviewApproval.mutate({ approval, decision: 'rejected' })}><XCircle className="size-4" /> Rejeitar</Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Modal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Criar tarefa de agente"
        description="O orquestrador verifica ferramentas permitidas e limites antes de executar."
        footer={<><Button variant="outline" onClick={() => setTaskModalOpen(false)}>Cancelar</Button><Button loading={createTask.isPending} onClick={() => createTask.mutate()}>Colocar na fila</Button></>}
      >
        <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); createTask.mutate() }}>
          <Select label="Agente" value={agentId} onChange={(event) => setAgentId(event.target.value)}>
            <option value="">Selecione um agente</option>
            {(agentsQuery.data ?? []).filter((agent) => agent.is_active).map((agent) => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
          </Select>
          <Textarea label="Objetivo" value={objective} onChange={(event) => setObjective(event.target.value)} placeholder="Ex.: preparar três ideias de conteúdo para o próximo evento" />
          <Input label="Prioridade (1 baixa, 10 alta)" type="number" min="1" max="10" value={priority} onChange={(event) => setPriority(event.target.value)} />
        </form>
      </Modal>
    </div>
  )
}
