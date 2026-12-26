-- ============================================================================
-- EVENTOS HUB — Migration 0002: AI agent templates e fn_create_tenant atualizada
-- Versão: 202611240002
-- Descrição: Templates de referência dos 10 agentes de IA e atualiza
-- fn_create_tenant para provisionar os agentes automaticamente por tenant.
-- ============================================================================

-- Tabela de templates globais de agentes (referência estrutural, não negócio)
CREATE TABLE IF NOT EXISTS ai_agent_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  category text NOT NULL,
  allowed_tools text[] NOT NULL DEFAULT '{}'::text[],
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  monthly_usage_limit int,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- Inserir templates dos 10 agentes (idempotente)
INSERT INTO ai_agent_templates (code, name, description, category, allowed_tools, config, monthly_usage_limit)
VALUES
  ('orchestrator', 'AI Orchestrator', 'Coordena todos os agentes, distribui tarefas, monitoriza resultados e solicita aprovação humana.', 'orchestration', ARRAY['task.create', 'task.delegate', 'task.monitor', 'approval.request'], '{"maxConcurrentTasks": 10, "taskTimeoutMinutes": 30, "requires_approval": false}'::jsonb, 1000),
  ('market-research', 'AI Market Research', 'Pesquisa tendências de festas, analisa concorrentes e identifica oportunidades comerciais.', 'market_research', ARRAY['catalog.read', 'venue.read', 'seo.analyze'], '{"maxTasksPerDay": 50, "requires_approval": false}'::jsonb, 500),
  ('lead-generation', 'AI Lead Generation', 'Prospecta potenciais clientes a partir de fontes públicas e autorizadas, com classificação de leads.', 'crm', ARRAY['crm.read', 'crm.create', 'lead.score'], '{"maxTasksPerDay": 100, "requires_approval": false}'::jsonb, 500),
  ('sales-agent', 'AI Sales Agent', 'Responde perguntas comerciais, recomenda salões/materiais e apresenta orçamentos.', 'sales', ARRAY['catalog.read', 'venue.read', 'quotation.create'], '{"maxTasksPerDay": 200, "requires_approval": false}'::jsonb, 700),
  ('whatsapp-assistant', 'AI WhatsApp Assistant', 'Atendimento automatizado 24h via WhatsApp com templates aprovados e consentimento.', 'communication', ARRAY['whatsapp.read', 'whatsapp.template', 'venue.read', 'catalog.read'], '{"maxTasksPerDay": 500, "requires_approval": true}'::jsonb, 1000),
  ('social-media-manager', 'AI Social Media Manager', 'Gestão de redes sociais: calendário editorial, legendas, hashtags e roteiros.', 'marketing', ARRAY['social.read', 'social.create', 'campaign.create'], '{"maxTasksPerDay": 100, "requires_approval": false}'::jsonb, 600),
  ('content-creator', 'AI Content Creator', 'Cria anúncios de salões, descrições de produtos e textos promocionais.', 'content', ARRAY['catalog.read', 'venue.read', 'content.generate'], '{"maxTasksPerDay": 200, "requires_approval": false}'::jsonb, 600),
  ('seo-specialist', 'AI SEO Specialist', 'Otimização de páginas, SEO local, meta títulos/descrições e dados estruturados.', 'seo', ARRAY['seo.analyze', 'seo.optimize', 'venue.read', 'catalog.read'], '{"maxTasksPerDay": 100, "requires_approval": false}'::jsonb, 500),
  ('customer-success', 'AI Customer Success', 'Acompanhamento pós-compra, lembretes autorizados e campanhas de fidelização.', 'customer_success', ARRAY['orders.read', 'customers.read', 'campaign.create'], '{"maxTasksPerDay": 100, "requires_approval": false}'::jsonb, 400),
  ('business-analyst', 'AI Business Analyst', 'Análise de vendas, reservas, faturamento e relatórios executivos.', 'analysis', ARRAY['orders.read', 'venue_bookings.read', 'campaigns.read', 'reports.view'], '{"maxTasksPerDay": 50, "requires_approval": false}'::jsonb, 500)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  category = EXCLUDED.category,
  allowed_tools = EXCLUDED.allowed_tools,
  config = EXCLUDED.config,
  monthly_usage_limit = EXCLUDED.monthly_usage_limit;

-- Atualizar fn_create_tenant para provisionar os 10 agentes automaticamente
CREATE OR REPLACE FUNCTION fn_create_tenant(
  p_name text,
  p_slug text,
  p_plan_key text DEFAULT 'starter'
)
RETURNS uuid AS $$
DECLARE
  v_tenant_id uuid;
  v_plan_id uuid;
BEGIN
  IF NOT is_platform_admin() THEN
    RAISE EXCEPTION 'Apenas Super Admin pode criar tenants.';
  END IF;

  INSERT INTO tenants (name, slug, status)
  VALUES (p_name, p_slug, 'trial')
  RETURNING id INTO v_tenant_id;

  INSERT INTO tenant_settings (tenant_id, plan_key)
  VALUES (v_tenant_id, p_plan_key);

  SELECT id INTO v_plan_id FROM subscription_plans WHERE key = p_plan_key LIMIT 1;
  IF v_plan_id IS NOT NULL THEN
    INSERT INTO subscriptions (tenant_id, plan_id, status)
    VALUES (v_tenant_id, v_plan_id, 'trialing');
  END IF;

  -- Provisionar os 10 agentes de IA a partir dos templates globais
  INSERT INTO ai_agents (tenant_id, code, name, description, category, status, is_active, allowed_tools, config, monthly_usage_limit)
  SELECT
    v_tenant_id,
    t.code,
    t.name,
    t.description,
    t.category,
    'active',
    true,
    t.allowed_tools,
    t.config,
    t.monthly_usage_limit
  FROM ai_agent_templates t
  WHERE t.is_active = true;

  RETURN v_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

COMMENT ON TABLE ai_agent_templates IS 'Templates globais de referência dos 10 agentes de IA.';