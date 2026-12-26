-- ============================================================================
-- EVENTOS HUB — Migration 0004: Seed estrutural, bootstrap de utilizadores,
-- onboarding de tenants e contexto de tenant ativo
-- Versão: 202611240004
-- Descrição:
--   * Semeia roles, permissions, role_permissions, subscription_plans,
--     event_types e categorias globais (apenas referência estrutural).
--   * Liga tenant_members.role_id a roles(id).
--   * Cria trigger handle_new_user para criar o profile no registo.
--   * Torna fn_create_tenant self-service e provisiona o proprietário.
--   * Adiciona profiles.active_tenant_id e fn_set_active_tenant para que o
--     RLS saiba qual é o tenant ativo do utilizador (multi-organização).
--   * Ajusta políticas de tenants/tenant_members para listar organizações.
-- Idempotente: pode ser reaplicada.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. ROLES (constraint de unicidade por nome + FK em tenant_members)
-- ---------------------------------------------------------------------------

DO $$ BEGIN
  ALTER TABLE roles ADD CONSTRAINT roles_name_key UNIQUE (name);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;

DO $$ BEGIN
  ALTER TABLE tenant_members
    ADD CONSTRAINT tenant_members_role_id_fkey
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;

INSERT INTO roles (name, description, is_platform_role)
VALUES
  ('platform_admin', 'Super Admin da plataforma', true),
  ('tenant_admin', 'Administrador do tenant', false),
  ('commercial_manager', 'Gestor comercial', false),
  ('marketing_manager', 'Gestor de marketing', false),
  ('collaborator', 'Colaborador', false)
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  is_platform_role = EXCLUDED.is_platform_role;

-- ---------------------------------------------------------------------------
-- 2. PERMISSIONS
-- ---------------------------------------------------------------------------

INSERT INTO permissions (key, description, resource, action)
VALUES
  ('catalog.manage', 'Gerir catálogo de produtos', 'catalog', 'manage'),
  ('venues.manage', 'Gerir salões e disponibilidade', 'venues', 'manage'),
  ('bookings.manage', 'Gerir reservas de salões', 'bookings', 'manage'),
  ('orders.manage', 'Gerir encomendas', 'orders', 'manage'),
  ('payments.manage', 'Gerir pagamentos e reembolsos', 'payments', 'manage'),
  ('crm.manage', 'Gerir leads e pipeline', 'crm', 'manage'),
  ('customers.manage', 'Gerir clientes', 'customers', 'manage'),
  ('marketing.manage', 'Gerir campanhas e redes sociais', 'marketing', 'manage'),
  ('ai.manage', 'Gerir agentes de IA e aprovações', 'ai', 'manage'),
  ('billing.manage', 'Gerir subscrição do tenant', 'billing', 'manage'),
  ('team.manage', 'Gerir membros e papéis do tenant', 'team', 'manage'),
  ('reports.view', 'Consultar relatórios e análises', 'reports', 'view')
ON CONFLICT (key) DO UPDATE SET
  description = EXCLUDED.description,
  resource = EXCLUDED.resource,
  action = EXCLUDED.action;

-- ---------------------------------------------------------------------------
-- 3. ROLE_PERMISSIONS
-- ---------------------------------------------------------------------------

-- tenant_admin: todas as permissões
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'tenant_admin'
ON CONFLICT DO NOTHING;

-- commercial_manager
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
  'catalog.manage','venues.manage','bookings.manage','orders.manage',
  'payments.manage','crm.manage','customers.manage','reports.view'
)
WHERE r.name = 'commercial_manager'
ON CONFLICT DO NOTHING;

-- marketing_manager
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
  'marketing.manage','ai.manage','crm.manage','customers.manage','reports.view'
)
WHERE r.name = 'marketing_manager'
ON CONFLICT DO NOTHING;

-- collaborator
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
  'catalog.manage','venues.manage','bookings.manage','orders.manage',
  'crm.manage','customers.manage'
)
WHERE r.name = 'collaborator'
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 4. SUBSCRIPTION PLANS (valores em cêntimos de AOA)
-- ---------------------------------------------------------------------------

INSERT INTO subscription_plans
  (key, name, description, monthly_price_cents, yearly_price_cents,
   max_users, max_products, max_reservations, max_ai_agents, max_campaigns, features, is_active)
VALUES
  ('starter', 'Starter', 'Para começar a vender e alugar.', 2500000, 25000000, 3, 50, 100, 2, 5,
    '{"support":"email"}'::jsonb, true),
  ('professional', 'Professional', 'Para fornecedores em crescimento.', 6000000, 60000000, 10, 300, 1000, 5, 20,
    '{"support":"email","reports":"basico"}'::jsonb, true),
  ('business', 'Business', 'Operação com equipa e múltiplos agentes.', 12000000, 120000000, 30, 2000, 10000, 10, 100,
    '{"support":"prioritario","reports":"avancado"}'::jsonb, true),
  ('enterprise', 'Enterprise', 'Limites alargados, SLA e integrações dedicadas.', 25000000, 250000000, 100, 100000, 1000000, 10, 1000,
    '{"support":"dedicado","reports":"avancado","sla":"personalizado"}'::jsonb, true)
ON CONFLICT (key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  monthly_price_cents = EXCLUDED.monthly_price_cents,
  yearly_price_cents = EXCLUDED.yearly_price_cents,
  max_users = EXCLUDED.max_users,
  max_products = EXCLUDED.max_products,
  max_reservations = EXCLUDED.max_reservations,
  max_ai_agents = EXCLUDED.max_ai_agents,
  max_campaigns = EXCLUDED.max_campaigns,
  features = EXCLUDED.features,
  is_active = EXCLUDED.is_active;

-- ---------------------------------------------------------------------------
-- 5. DADOS DE REFERÊNCIA GLOBAIS (event_types, categories)
-- ---------------------------------------------------------------------------

INSERT INTO event_types (tenant_id, name, slug)
SELECT NULL, v.name, v.slug
FROM (VALUES
  ('Aniversário', 'aniversario'),
  ('Casamento', 'casamento'),
  ('Corporativo', 'corporativo'),
  ('Batizado', 'batizado'),
  ('Formatura', 'formatura'),
  ('Outro', 'outro')
) AS v(name, slug)
WHERE NOT EXISTS (
  SELECT 1 FROM event_types e WHERE e.tenant_id IS NULL AND e.slug = v.slug::citext
);

INSERT INTO categories (tenant_id, name, slug, icon)
SELECT NULL, v.name, v.slug, v.icon
FROM (VALUES
  ('Balões', 'baloes', 'balloon'),
  ('Decoração', 'decoracao', 'sparkles'),
  ('Tendas', 'tendas', 'tent'),
  ('Som', 'som', 'speaker'),
  ('Iluminação', 'iluminacao', 'lightbulb'),
  ('Catering', 'catering', 'utensils'),
  ('Fotografia', 'fotografia', 'camera'),
  ('Mobiliário', 'mobiliario', 'armchair')
) AS v(name, slug, icon)
WHERE NOT EXISTS (
  SELECT 1 FROM categories c WHERE c.tenant_id IS NULL AND c.slug = v.slug::citext
);

-- ---------------------------------------------------------------------------
-- 6. PROFILES: tenant ativo + criação automática no registo
-- ---------------------------------------------------------------------------

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS active_tenant_id uuid REFERENCES tenants(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION current_tenant_id()
RETURNS uuid AS $$
DECLARE
  v_user_id uuid;
  v_tenant_id uuid;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Preferir o tenant explicitamente ativo do utilizador (se ainda for membro).
  SELECT p.active_tenant_id INTO v_tenant_id FROM profiles p WHERE p.id = v_user_id;
  IF v_tenant_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM tenant_members tm
    WHERE tm.user_id = v_user_id AND tm.tenant_id = v_tenant_id AND tm.status = 'active'
  ) THEN
    RETURN v_tenant_id;
  END IF;

  -- Fallback: associação ativa mais recente.
  SELECT tm.tenant_id INTO v_tenant_id
  FROM tenant_members tm
  WHERE tm.user_id = v_user_id
    AND tm.status = 'active'
  ORDER BY tm.created_at DESC
  LIMIT 1;

  RETURN v_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION fn_set_active_tenant(p_tenant_id uuid)
RETURNS void AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM tenant_members tm
    WHERE tm.user_id = v_user_id AND tm.tenant_id = p_tenant_id AND tm.status = 'active'
  ) THEN
    RAISE EXCEPTION 'Sem acesso a esta organização.';
  END IF;

  UPDATE profiles SET active_tenant_id = p_tenant_id, updated_at = clock_timestamp()
  WHERE id = v_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_tenant_member(p_tenant_id uuid)
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM tenant_members tm
    WHERE tm.tenant_id = p_tenant_id AND tm.user_id = auth.uid() AND tm.status = 'active'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Trigger: cria o profile a partir do registo Supabase Auth.
-- O primeiro utilizador da plataforma torna-se Super Admin (bootstrap).
CREATE OR REPLACE FUNCTION fn_handle_new_user()
RETURNS trigger AS $$
DECLARE
  v_is_first boolean;
  v_full_name text;
BEGIN
  v_full_name := NULLIF(trim(coalesce(NEW.raw_user_meta_data->>'full_name', '')), '');

  SELECT NOT EXISTS (SELECT 1 FROM profiles WHERE is_platform_admin = true)
  INTO v_is_first;

  INSERT INTO profiles (id, full_name, is_platform_admin)
  VALUES (NEW.id, v_full_name, coalesce(v_is_first, false))
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION fn_handle_new_user();

-- ---------------------------------------------------------------------------
-- 7. ONBOARDING: fn_create_tenant self-service
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fn_create_tenant(
  p_name text,
  p_slug text,
  p_plan_key text DEFAULT 'starter'
)
RETURNS uuid AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_tenant_id uuid;
  v_plan_id uuid;
  v_role_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Autenticação necessária para criar uma organização.';
  END IF;

  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'O nome da organização deve ter pelo menos 2 caracteres.';
  END IF;

  IF p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' THEN
    RAISE EXCEPTION 'Identificador inválido: use letras minúsculas, números e hífenes.';
  END IF;

  IF EXISTS (SELECT 1 FROM tenants t WHERE t.slug = p_slug::citext) THEN
    RAISE EXCEPTION 'Já existe uma organização com o identificador %.', p_slug;
  END IF;

  INSERT INTO tenants (name, slug, status)
  VALUES (trim(p_name), lower(p_slug), 'trial')
  RETURNING id INTO v_tenant_id;

  INSERT INTO tenant_settings (tenant_id, plan_key)
  VALUES (v_tenant_id, coalesce(p_plan_key, 'starter'));

  SELECT id INTO v_plan_id FROM subscription_plans WHERE key = coalesce(p_plan_key, 'starter') LIMIT 1;
  IF v_plan_id IS NOT NULL THEN
    INSERT INTO subscriptions (tenant_id, plan_id, status, started_at)
    VALUES (v_tenant_id, v_plan_id, 'trialing', clock_timestamp())
    ON CONFLICT (tenant_id) DO NOTHING;
  END IF;

  SELECT id INTO v_role_id FROM roles WHERE name = 'tenant_admin' LIMIT 1;
  IF v_role_id IS NULL THEN
    RAISE EXCEPTION 'Papel tenant_admin não configurado.';
  END IF;

  INSERT INTO tenant_members (tenant_id, user_id, role_id, status)
  VALUES (v_tenant_id, v_user_id, v_role_id, 'active')
  ON CONFLICT (tenant_id, user_id) DO NOTHING;

  -- Provisionar os 10 agentes de IA a partir dos templates globais.
  INSERT INTO ai_agents
    (tenant_id, code, name, description, category, status, is_active, allowed_tools, config, monthly_usage_limit)
  SELECT
    v_tenant_id, t.code, t.name, t.description, t.category, 'active', true,
    t.allowed_tools, t.config, t.monthly_usage_limit
  FROM ai_agent_templates t
  WHERE t.is_active = true
  ON CONFLICT (tenant_id, code) DO NOTHING;

  -- Ativar o novo tenant para o utilizador.
  UPDATE profiles SET active_tenant_id = v_tenant_id WHERE id = v_user_id;

  RETURN v_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------------------------------------------------------------------------
-- 8. POLÍTICAS DE LISTAGEM DE ORGANIZAÇÕES
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS tenants_visible_to_members ON tenants;
CREATE POLICY tenants_visible_to_members ON tenants FOR SELECT
USING (is_platform_admin() OR is_tenant_member(id));

DROP POLICY IF EXISTS tenant_members_own_tenant ON tenant_members;
DROP POLICY IF EXISTS tenant_members_select_own ON tenant_members;
CREATE POLICY tenant_members_select_own ON tenant_members FOR SELECT
USING (is_platform_admin() OR user_id = auth.uid() OR tenant_id = current_tenant_id());

DROP POLICY IF EXISTS tenant_members_manage ON tenant_members;
CREATE POLICY tenant_members_manage ON tenant_members FOR ALL
USING (is_platform_admin() OR (tenant_id = current_tenant_id() AND has_tenant_permission('team.manage')))
WITH CHECK (is_platform_admin() OR tenant_id = current_tenant_id());

COMMENT ON COLUMN profiles.active_tenant_id IS 'Tenant ativo escolhido pelo utilizador; usado por current_tenant_id() nas políticas RLS.';
COMMENT ON FUNCTION fn_create_tenant(text, text, text) IS 'Onboarding self-service: cria tenant, definições, subscrição, membro proprietário e agentes de IA.';
