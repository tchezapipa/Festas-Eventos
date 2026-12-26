import { requireSupabase } from '../lib/supabase'

export type CreateAgentTaskInput = {
  tenantId: string
  agentCode: string
  objective: string
  priority?: number
  requestedBy?: string
}

export type AgentTaskResult = {
  success: boolean
  task_id: string
  status: string
  output?: unknown
  message?: string
}

/**
 * Cria uma tarefa no orquestrador central de IA. O orquestrador valida o tenant,
 * as ferramentas autorizadas e decide se a ação exige aprovação humana.
 */
export async function createAgentTask(input: CreateAgentTaskInput): Promise<AgentTaskResult> {
  const { data, error } = await requireSupabase().functions.invoke<AgentTaskResult>('ai-orchestrator', {
    body: {
      action: 'create',
      tenant_id: input.tenantId,
      agent_code: input.agentCode,
      objective: input.objective.trim(),
      priority: input.priority ?? 5,
      requested_by: input.requestedBy ?? null,
    },
  })
  if (error) throw error
  if (!data) throw new Error('O orquestrador não devolveu confirmação.')
  return data
}

/** Aprova uma tarefa pendente; a execução só continua após revisão humana. */
export async function approveAgentTask(taskId: string, reviewedBy: string): Promise<void> {
  const { error } = await requireSupabase().functions.invoke('ai-orchestrator', {
    body: { action: 'approve_task', task_id: taskId, reviewed_by: reviewedBy },
  })
  if (error) throw error
}
