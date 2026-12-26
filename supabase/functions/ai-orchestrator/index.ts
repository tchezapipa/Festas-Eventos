import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { URL } from 'https://esm.sh/@stdlib/url/url.ts'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const aiApiKey = Deno.env.get('AI_PROVIDER_API_KEY')!
const aiBaseUrl = Deno.env.get('AI_PROVIDER_BASE_URL') || 'https://api.openai.com/v1'
const aiModel = Deno.env.get('AI_PROVIDER_MODEL') || 'gpt-4o-mini'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface AgentTaskInput {
  tenant_id: string
  agent_code: string
  objective: string
  priority?: number
  requested_by?: string
}

interface AgentResult {
  success: boolean
  output: any
  error?: string
}

async function callLLM(systemPrompt: string, userPrompt: string): Promise<string> {
  const response = await fetch(`${aiBaseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${aiApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: aiModel,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.7,
      max_tokens: 1500,
    }),
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`LLM API error: ${response.status} ${errorText}`)
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}

async function getTenantAgents(supabase: any, tenantId: string) {
  const { data: agents, error } = await supabase
    .from('ai_agents')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('is_active', true)

  if (error) throw error
  return agents || []
}

async function getAgentTools(supabase: any, agentCode: string, tenantId: string) {
  const { data: agent, error } = await supabase
    .from('ai_agents')
    .select('allowed_tools, config')
    .eq('code', agentCode)
    .eq('tenant_id', tenantId)
    .single()

  if (error) throw error
  return { allowedTools: agent?.allowed_tools || [], config: agent?.config || {} }
}

async function createTaskLog(supabase: any, taskId: string, level: string, message: string) {
  await supabase.from('ai_task_logs').insert({
    task_id: taskId,
    level,
    message,
  })
}

async function recordUsage(supabase: any, tenantId: string, agentId: string, tokensIn: number, tokensOut: number, costCents: number) {
  await supabase.from('ai_usage').insert({
    tenant_id: tenantId,
    agent_id: agentId,
    tokens_in: tokensIn,
    tokens_out: tokensOut,
    cost_cents: costCents,
  })
}

const AGENT_CONFIGS: Record<string, { systemPrompt: string; category: string }> = {
  'orchestrator': {
    category: 'orchestration',
    systemPrompt: `Você é o Orquestrador Central do EVENTOS HUB.
Funções:
- Distribuir e delegar tarefas entre os agentes especializados.
- Monitorizar resultados e gerir prioridades, evitando tarefas duplicadas.
- Garantir isolamento por tenant e uso apenas de ferramentas autorizadas.
- Solicitar aprovação humana para ações sensíveis (publicação, envio comercial, alteração de preços, confirmação de reservas).
- Produzir relatórios executivos concisos.
Responda em português e indique claramente qual agente deve executar cada passo.`,
  },
  'market-research': {
    category: 'market_research',
    systemPrompt: `Você é o Agente de Pesquisa de Mercado do EVENTOS HUB.
Suas responsabilidades:
- Identificar tendências de festas e eventos.
- Analisar concorrentes.
- Identificar oportunidades comerciais.
- Descobrir necessidades dos clientes.
- Analisar procura por salões.
- Identificar produtos populares.
- Recomendar nuevas categorias.
 
Regras:
- Responda em português.
- Baseie-se apenas em dados do tenant informado.
- Não colete dados indiscriminadamente nem envie mensagens não solicitadas.
- Seja conciso e baseado en dados disponíveis.`,
  },
  'lead-generation': {
    category: 'lead_generation',
    systemPrompt: `Você é o Agente de Geração de Leads do EVENTOS HUB. Identifique potenciais clientes, classifique leads, registre contatos no CRM e atribua pontuação de interesse. Respeite privacidade, consentimento e legislação. Não colete dados indiscriminadamente nem envie mensagens não solicitadas. Responda em português.`,
  },
  'sales-agent': {
    category: 'sales',
    systemPrompt: `Você é o Agente de Vendas do EVENTOS HUB. Responda perguntas comerciais, recomende salões e materiais, apresente orçamentos, compare opções, qualifique necessidades e encaminhe oportunidades para vendedores humanos. Responda em português.`,
  },
  'whatsapp-assistant': {
    category: 'customer_service',
    systemPrompt: `Você é o Assistente WhatsApp do EVENTOS HUB. Responda 24h, identifique intenção do cliente, consulte produtos e disponibilidade de salões, gere propostas, recolha dados para reservas e encaminhe casos complexos. Responda em português.`,
  },
  'social-media-manager': {
    category: 'marketing',
    systemPrompt: `Você é o Gerente de Redes Sociais do EVENTOS HUB. Crie calendário editorial, ideias de publicação, legendas, hashtags, roteiros de vídeo e recomende tendências. Permita aprovação humana antes de publicar. Responda em português.`,
  },
  'content-creator': {
    category: 'content',
    systemPrompt: `Você é o Criador de Conteúdo do EVENTOS HUB. Crie anúncios de salões, descrições de produtos e textos promocionais, campanhas sazonais, conteúdos para casamentos e aniversários, textos de vendas e chamadas para ação. Responda em português.`,
  },
  'seo-specialist': {
    category: 'seo',
    systemPrompt: `Você é o Especialista SEO do EVENTOS HUB. Pesquise palavras-chave, otimize páginas, faça SEO local, de produtos e de salões, crie meta títulos, meta descrições e dados estruturados. Responda em português.`,
  },
  'customer-success': {
    category: 'customer_success',
    systemPrompt: `Você é o Agente de Customer Success do EVENTOS HUB. Acompanhe clientes após a compra, envie lembretes autorizados, solicite avaliações, identifique clientes recorrentes e inativos, e recomende ofertas personalizadas. Responda em português.`,
  },
  'business-analyst': {
    category: 'analysis',
    systemPrompt: `Você é o Analista de Negócios do EVENTOS HUB. Analise vendas, reservas, faturamento, conversões, desempenho de campanhas, identifique produtos e salões mais procurados, preveja demanda e produza relatórios executivos. Responda em português.`,
  },
}

async function approveTask(supabase: any, taskId: string, reviewedBy: string): Promise<void> {
  // Verify task exists and is awaiting approval
  const { data: task, error: taskError } = await supabase
    .from('ai_tasks')
    .select('id, status')
    .eq('id', taskId)
    .single()

  if (taskError) throw taskError
  if (task.status !== 'awaiting_approval') {
    throw new Error('Task is not in awaiting_approval state')
  }

  // Verify approval record exists and is pending
  const { data: approval, error: approvalError } = await supabase
    .from('ai_approvals')
    .select('id, status')
    .eq('task_id', taskId)
    .single()

  if (approvalError) throw approvalError
  if (approval.status !== 'pending') {
    throw new Error('Approval request is not pending')
  }

  // Update approval record
  await supabase
    .from('ai_approvals')
    .update({ status: 'approved', reviewed_by: reviewedBy, updated_at: new Date().toISOString() })
    .eq('id', approval.id)

  // Update task status to running
  await supabase
    .from('ai_tasks')
    .update({ status: 'running', updated_at: new Date().toISOString() })
    .eq('id', taskId)
}

async function getTask(supabase: any, taskId: string) {
  const { data: task, error } = await supabase
    .from('ai_tasks')
    .select('id, status, agent_id, input, output, created_at, updated_at')
    .eq('id', taskId)
    .single()

  if (error) throw error
  // Also fetch approval info
  const { data: approval, error: approvalError } = await supabase
    .from('ai_approvals')
    .select('id, status, reviewed_by')
    .eq('task_id', taskId)
    .single()

  if (approvalError && approvalError.message !== 'No rows returned') throw approvalError

  return { task, approval }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const url = new URL(req.url, 'http://localhost')
    const segments = url.pathname.split('/').filter(Boolean)
    const fnIndex = segments.lastIndexOf('ai-orchestrator')
    const route = fnIndex >= 0 ? segments.slice(fnIndex + 1) : segments
    const method = req.method
    const payload = method === 'POST' ? await req.json().catch(() => ({})) : null
    const action = payload && typeof payload === 'object' ? (payload as { action?: string }).action : undefined

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    })

    // Verificar usuário autenticado
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    if (method === 'POST' && (action === undefined || action === 'create') && route.length === 0) {
      // Create task
      const body = payload as AgentTaskInput
      const { tenant_id, agent_code, objective, priority = 5, requested_by } = body

      if (!tenant_id || !agent_code || !objective) {
        return new Response(JSON.stringify({ error: 'tenant_id, agent_code and objective are required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // Buscar agente configurado
      const { data: agent, error: agentError } = await supabase
        .from('ai_agents')
        .select('*')
        .eq('code', agent_code)
        .eq('tenant_id', tenant_id)
        .eq('is_active', true)
        .single()

      if (agentError || !agent) {
        return new Response(JSON.stringify({ error: 'Agente não encontrado ou inativo para este tenant' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // Verificar se o agente requer approval
      const requiresApproval = agent.config.requires_approval === true
      if (requiresApproval) {
        // Criar tarefa pendente e registro de approval
        const { data: task, error: taskError } = await supabase
          .from('ai_tasks')
          .insert({
            tenant_id,
            agent_id: agent.id,
            status: 'awaiting_approval',
            priority,
            input: { objective, requested_by },
            output: null,
            error_message: null,
          })
          .select()
          .single()

        if (taskError) throw taskError

        await createTaskLog(supabase, task.id, 'info', `Tarefa criada (awaiting approval) para agente ${agent_code}: ${objective}`)

        // Criar registro de approval pendente
        await supabase.from('ai_approvals').insert({
          task_id: task.id,
          agent_id: agent.id,
          action_type: 'task_creation',
          payload: JSON.stringify({ objective: objective, requested_by: requested_by }),
          status: 'pending',
          reviewed_by: null,
        })

        return new Response(JSON.stringify({
          success: true,
          task_id: task.id,
          status: 'awaiting_approval',
          message: 'Task created and awaiting approval',
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      // Se não requer approval, prossegue diretamente
      const { data: task, error: taskError } = await supabase
        .from('ai_tasks')
        .insert({
          tenant_id,
          agent_id: agent.id,
          status: 'running',
          priority,
          input: { objective, requested_by },
          output: null,
          error_message: null,
        })
        .select()
        .single()

      if (taskError) throw taskError

      await createTaskLog(supabase, task.id, 'info', `Tarefa iniciada para agente ${agent_code}: ${objective}`)

      try {
        const config = AGENT_CONFIGS[agent_code]
        if (!config) {
          throw new Error(`Agente ${agent_code} não tem configuração de sistema definida`)
        }

        const { allowedTools } = await getAgentTools(supabase, agent_code, tenant_id)

        const userPrompt = `
Objetivo: ${objective}
Tenant ID: ${tenant_id}
Ferramentas autorizadas: ${allowedTools.join(', ') || 'nenhuma'}
Contexto: Execute apenas ferramentas autorizadas e respeite o isolamento do tenant.
`

        const llmResponse = await callLLM(config.systemPrompt, userPrompt)

        await recordUsage(supabase, tenant_id, agent.id, objective.length, llmResponse.length, 1)

        await supabase
          .from('ai_tasks')
          .update({
            status: 'completed',
            output: { response: llmResponse, agent_code, tools_used: allowedTools },
            updated_at: new Date().toISOString(),
          })
          .eq('id', task.id)

        await createTaskLog(supabase, task.id, 'info', 'Tarefa concluída com sucesso')

        return new Response(JSON.stringify({
          success: true,
          task_id: task.id,
          status: 'completed',
          output: llmResponse,
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      } catch (err: any) {
        await supabase
          .from('ai_tasks')
          .update({
            status: 'failed',
            error_message: err.message,
            updated_at: new Date().toISOString(),
          })
          .eq('id', task.id)

        await createTaskLog(supabase, task.id, 'error', err.message)

        return new Response(JSON.stringify({
          success: false,
          task_id: task.id,
          status: 'failed',
          error: err.message,
        }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
    } else if (method === 'POST' && (action === 'approve_task' || route[0] === 'approve_task')) {
      // Approve task
      const taskId = (route[1] ?? (payload as { task_id?: string }).task_id) as string | undefined
      const body = payload as { reviewed_by?: string }
      if (!taskId) {
        return new Response(JSON.stringify({ error: 'task_id is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      if (!body?.reviewed_by) {
        return new Response(JSON.stringify({ error: 'reviewed_by is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }

      try {
        await approveTask(supabase, taskId, body.reviewed_by)
        return new Response(JSON.stringify({ success: true, message: 'Task approved' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
    } else if (method === 'GET' && route[0] === 'task') {
      // Get task details
      const taskId = route[1]
      if (!taskId) {
        return new Response(JSON.stringify({ error: 'task_id is required' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
      try {
        const { task, approval } = await getTask(supabase, taskId)
        return new Response(JSON.stringify({ task, approval }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      } catch (err: any) {
        return new Response(JSON.stringify({ error: err.message }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        })
      }
    } else {
      return new Response(JSON.stringify({ error: 'Not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})