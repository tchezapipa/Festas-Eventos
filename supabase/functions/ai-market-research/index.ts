import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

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
  agent_id: string
  objective: string
  priority?: number
  requested_by?: string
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

const SYSTEM_PROMPT = `Você é o Agente de Pesquisa de Mercado do EVENTOS HUB.
Suas responsabilidades:
- Identificar tendências de festas e eventos.
- Analisar concorrentes.
- Identificar oportunidades comerciais.
- Descobrir necessidades dos clientes.
- Analisar procura por salões.
- Identificar produtos populares.
- Recomendar novas categorias.

Regras:
- Responda em português.
- Baseie-se apenas em dados do tenant informado.
- Não colete dados indiscriminadamente nem envie mensagens não solicitadas.
- Seja conciso e baseado em dados disponíveis.`

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      global: { headers: { Authorization: authHeader } },
    })

    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const body: AgentTaskInput = await req.json()
    const { tenant_id, agent_id, objective, priority = 5, requested_by } = body

    if (!tenant_id || !agent_id || !objective) {
      return new Response(JSON.stringify({ error: 'tenant_id, agent_id and objective are required' }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    // Verificar se o agente pertence ao tenant
    const { data: agent, error: agentError } = await supabase
      .from('ai_agents')
      .select('*')
      .eq('id', agent_id)
      .eq('tenant_id', tenant_id)
      .eq('is_active', true)
      .single()

    if (agentError || !agent) {
      return new Response(JSON.stringify({ error: 'Agente não encontrado ou inativo para este tenant' }), { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

    const { data: task, error: taskError } = await supabase
      .from('ai_tasks')
      .insert({
        tenant_id,
        agent_id,
        status: 'running',
        priority,
        input: { objective, requested_by, agent_code: agent.code },
        output: null,
        error_message: null,
      })
      .select()
      .single()

    if (taskError) throw taskError

    await createTaskLog(supabase, task.id, 'info', `Pesquisa de mercado iniciada: ${objective}`)

    try {
      const userPrompt = `
Objetivo: ${objective}
Tenant ID: ${tenant_id}
Agente: ${agent.name} (${agent.code})
Contexto: Pesquise tendências de mercado para festas e eventos no âmbito deste tenant.
`

      const llmResponse = await callLLM(SYSTEM_PROMPT, userPrompt)

      await recordUsage(supabase, tenant_id, agent_id, objective.length, llmResponse.length, 1)

      await supabase
        .from('ai_tasks')
        .update({
          status: 'completed',
          output: { response: llmResponse, agent_code: agent.code, category: 'market_research' },
          updated_at: new Date().toISOString(),
        })
        .eq('id', task.id)

      await createTaskLog(supabase, task.id, 'info', 'Pesquisa de mercado concluída')

      return new Response(JSON.stringify({
        success: true,
        task_id: task.id,
        status: 'completed',
        output: llmResponse,
      }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

    } catch (err: any) {
      await supabase
        .from('ai_tasks')
        .update({ status: 'failed', error_message: err.message, updated_at: new Date().toISOString() })
        .eq('id', task.id)
      await createTaskLog(supabase, task.id, 'error', err.message)
      return new Response(JSON.stringify({ success: false, task_id: task.id, status: 'failed', error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
    }

  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  }
})
