-- ============================================================================
-- EVENTOS HUB — Migration 0001: Core schema (multi-tenant, RLS, RBAC)
-- Versão: 202611240001
-- Descrição: Esquema de fundação da plataforma SaaS multi-tenant.
-- Todos os objetos pertencentes a um tenant incluem tenant_id e são protegidos
-- por Row Level Security. Apenas dados de referência estrutural são semeados.
-- Nunca semear dados fictícios de negócio (tenants, produtos, leads, encomendas).
-- ============================================================================

-- Extensões
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
-- Necessário para a exclusão de gama de reservas (uuid/tenant_id em GiST).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- Enums de estado (usados como CHECK constraints para portabilidade)
-- ---------------------------------------------------------------------------

DO $$ BEGIN
  CREATE TYPE tenant_status AS ENUM ('trial', 'active', 'suspended', 'cancelled');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE membership_status AS ENUM ('invited', 'active', 'suspended');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('trialing', 'active', 'past_due', 'canceled', 'unpaid');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE commercial_model AS ENUM ('sale', 'rental');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('pending', 'confirmed', 'completed', 'cancelled', 'refunded');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE order_status AS ENUM ('draft', 'pending_payment', 'paid', 'partially_paid', 'shipped', 'completed', 'cancelled', 'refunded');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending', 'confirmed', 'failed', 'refunded', 'partially_refunded');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE lead_status AS ENUM ('new', 'contacted', 'qualified', 'negotiation', 'proposal_sent', 'won', 'lost');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE ai_task_status AS ENUM ('pending', 'running', 'awaiting_approval', 'completed', 'failed');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE ai_approval_status AS ENUM ('pending', 'approved', 'rejected', 'executed', 'expired');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE social_post_status AS ENUM ('draft', 'scheduled', 'published', 'failed');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ---------------------------------------------------------------------------
-- Função auxiliar de contexto de tenant (usada pelas políticas RLS)
-- Devolve o tenant_id da associação ativa do utilizador autenticado.
-- Retorna NULL quando não há sessão ou não há tenant ativo.
-- ---------------------------------------------------------------------------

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

  -- Supabase armazena o JWT; usamos a função built-in para obter o user id.
  -- O tenant ativo é obtido da associação activa do utilizador.
  SELECT tm.tenant_id INTO v_tenant_id
  FROM tenant_members tm
  WHERE tm.user_id = v_user_id
    AND tm.status = 'active'
  ORDER BY tm.created_at DESC
  LIMIT 1;

  RETURN v_tenant_id;
END;
$$ LANGUAGE plpgsql STRICT SECURITY DEFINER
SET search_path = public;

-- Função para verificar se o utilizador é Super Admin da plataforma.
CREATE OR REPLACE FUNCTION is_platform_admin()
RETURNS boolean AS $$
DECLARE
  v_is_admin boolean;
BEGIN
  SELECT p.is_platform_admin INTO v_is_admin
  FROM profiles p
  WHERE p.id = auth.uid();

  RETURN COALESCE(v_is_admin, false);
END;
$$ LANGUAGE plpgsql STRICT SECURITY DEFINER
SET search_path = public;

-- Função auxiliar para verificar uma permissão do papel do membro ativo.
CREATE OR REPLACE FUNCTION has_tenant_permission(perm_key text)
RETURNS boolean AS $$
DECLARE
  v_tenant_id uuid;
  v_user_id uuid;
  v_count int;
BEGIN
  IF is_platform_admin() THEN
    RETURN true;
  END IF;

  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  v_tenant_id := current_tenant_id();
  IF v_tenant_id IS NULL THEN
    RETURN false;
  END IF;

  SELECT count(*) INTO v_count
  FROM tenant_members tm
  JOIN role_permissions rp ON rp.role_id = tm.role_id
  JOIN permissions p ON p.id = rp.permission_id
  WHERE tm.user_id = v_user_id
    AND tm.tenant_id = v_tenant_id
    AND tm.status = 'active'
    AND p.key = perm_key;

  RETURN v_count > 0;
END;
$$ LANGUAGE plpgsql STRICT SECURITY DEFINER
SET search_path = public;

-- ---------------------------------------------------------------------------
-- Trigger para updated_at automático
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION trigger_set_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = clock_timestamp();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- 1. MULTI-TENANT E AUTENTICAÇÃO
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug citext NOT NULL UNIQUE,
  status tenant_status NOT NULL DEFAULT 'trial',
  logo_url text,
  primary_color text NOT NULL DEFAULT '#f97316',
  timezone text NOT NULL DEFAULT 'Africa/Luanda',
  currency text NOT NULL DEFAULT 'AOA',
  country_code text NOT NULL DEFAULT 'AO',
  contact_email text,
  contact_phone text,
  whatsapp_number text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS tenant_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  domain citext NOT NULL UNIQUE,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS tenant_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
  plan_key text NOT NULL DEFAULT 'starter',
  max_users int NOT NULL DEFAULT 3,
  max_products int NOT NULL DEFAULT 50,
  max_reservations int NOT NULL DEFAULT 100,
  max_ai_agents int NOT NULL DEFAULT 2,
  max_campaigns int NOT NULL DEFAULT 5,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  branding jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- profiles está vinculado a auth.users (Supabase Auth). id = auth.users.id.
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  phone text,
  avatar_url text,
  locale text NOT NULL DEFAULT 'pt-PT',
  is_platform_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS tenant_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL,
  status membership_status NOT NULL DEFAULT 'invited',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  is_platform_role boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  description text,
  resource text NOT NULL,
  action text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  description text,
  monthly_price_cents bigint NOT NULL DEFAULT 0,
  yearly_price_cents bigint NOT NULL DEFAULT 0,
  max_users int NOT NULL DEFAULT 3,
  max_products int NOT NULL DEFAULT 50,
  max_reservations int NOT NULL DEFAULT 100,
  max_ai_agents int NOT NULL DEFAULT 2,
  max_campaigns int NOT NULL DEFAULT 5,
  features jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL UNIQUE REFERENCES tenants(id) ON DELETE CASCADE,
  plan_id uuid NOT NULL REFERENCES subscription_plans(id),
  status subscription_status NOT NULL DEFAULT 'trialing',
  started_at timestamptz,
  ends_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 2. CATÁLOGO
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  email citext,
  phone text,
  company text,
  province text,
  municipality text,
  neighborhood text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid, -- NULL = categoria global da plataforma
  name text NOT NULL,
  slug citext NOT NULL,
  icon text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT categories_tenant_slug_unique UNIQUE (tenant_id, slug)
);

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  slug citext NOT NULL,
  sku text NOT NULL,
  description text,
  commercial_model commercial_model NOT NULL DEFAULT 'sale',
  sale_price_cents bigint,
  rental_price_per_day_cents bigint,
  deposit_amount_cents bigint,
  stock_quantity int NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  allows_delivery boolean NOT NULL DEFAULT true,
  allows_pickup boolean NOT NULL DEFAULT true,
  province text,
  municipality text,
  neighborhood text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT products_tenant_slug_unique UNIQUE (tenant_id, slug),
  CONSTRAINT products_sku_unique_per_tenant UNIQUE (tenant_id, sku),
  CONSTRAINT products_sale_price_required CHECK (
    (commercial_model = 'sale' AND sale_price_cents IS NOT NULL) OR commercial_model <> 'sale'
  ),
  CONSTRAINT products_rental_price_required CHECK (
    (commercial_model = 'rental' AND rental_price_per_day_cents IS NOT NULL) OR commercial_model <> 'rental'
  ),
  CONSTRAINT products_stock_non_negative CHECK (stock_quantity >= 0)
);

CREATE TABLE IF NOT EXISTS product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  url text,
  is_cover boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  name text NOT NULL,
  sku text,
  price_adjustment_cents bigint NOT NULL DEFAULT 0,
  stock_quantity int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id) ON DELETE CASCADE,
  change_type text NOT NULL CHECK (change_type IN ('sale','rental_return','adjustment','restock','damage')),
  quantity_change int NOT NULL,
  reason text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS rental_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  total_quantity int NOT NULL DEFAULT 0,
  available_quantity int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT rental_items_available_non_negative CHECK (available_quantity >= 0)
);

CREATE TABLE IF NOT EXISTS rental_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rental_item_id uuid NOT NULL REFERENCES rental_items(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  available_quantity int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT rental_availability_dates_valid CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS service_providers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  contact_email text,
  contact_phone text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  service_provider_id uuid REFERENCES service_providers(id) ON DELETE SET NULL,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  name text NOT NULL,
  description text,
  price_cents bigint,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 3. SALÕES E EVENTOS
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug citext NOT NULL,
  description text,
  address text,
  province text,
  municipality text,
  neighborhood text,
  latitude double precision,
  longitude double precision,
  max_capacity int NOT NULL DEFAULT 1,
  price_hour_cents bigint,
  price_half_day_cents bigint,
  price_full_day_cents bigint,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT venues_tenant_slug_unique UNIQUE (tenant_id, slug)
);

CREATE TABLE IF NOT EXISTS venue_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  url text,
  is_cover boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS venue_features (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS venue_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  is_blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT venue_availability_dates_valid CHECK (end_at > start_at)
);

CREATE TABLE IF NOT EXISTS venue_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  status booking_status NOT NULL DEFAULT 'pending',
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  price_cents bigint NOT NULL DEFAULT 0,
  deposit_cents bigint NOT NULL DEFAULT 0,
  paid_cents bigint NOT NULL DEFAULT 0,
  caucao_cents bigint NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT venue_bookings_dates_valid CHECK (end_at > start_at),
  CONSTRAINT venue_bookings_paid_not_negative CHECK (paid_cents >= 0)
);

-- Exclusão de gama para impedir reservas duplicadas de venue (mesmo tenant, períodos sobrepostos, ativos).
CREATE TABLE IF NOT EXISTS venue_booking_ranges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  periodo tstzrange NOT NULL,
  status booking_status NOT NULL DEFAULT 'pending',
  EXCLUDE USING gist (tenant_id WITH =, venue_id WITH =, periodo WITH &&)
  WHERE (status <> 'cancelled' AND status <> 'refunded')
);

CREATE TABLE IF NOT EXISTS booking_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES venue_bookings(id) ON DELETE CASCADE,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  name text NOT NULL,
  price_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS event_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug citext NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS event_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text,
  price_cents bigint NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 4. COMÉRCIO
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  session_id text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL REFERENCES carts(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  quantity int NOT NULL DEFAULT 1,
  unit_price_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  status order_status NOT NULL DEFAULT 'draft',
  total_cents bigint NOT NULL DEFAULT 0,
  paid_cents bigint NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'AOA',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT orders_paid_not_negative CHECK (paid_cents >= 0),
  CONSTRAINT orders_total_not_negative CHECK (total_cents >= 0)
);

CREATE TABLE IF NOT EXISTS contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  booking_id uuid REFERENCES venue_bookings(id) ON DELETE SET NULL,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  storage_path text NOT NULL,
  url text,
  signed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id) ON DELETE SET NULL,
  quantity int NOT NULL DEFAULT 1,
  unit_price_cents bigint NOT NULL DEFAULT 0,
  commercial_model commercial_model NOT NULL DEFAULT 'sale',
  rental_start_date date,
  rental_end_date date,
  deposit_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES venue_bookings(id) ON DELETE SET NULL,
  amount_cents bigint NOT NULL,
  currency text NOT NULL DEFAULT 'AOA',
  status payment_status NOT NULL DEFAULT 'pending',
  provider text,
  provider_reference text,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT payments_amount_positive CHECK (amount_cents > 0)
);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  number text NOT NULL,
  total_cents bigint NOT NULL DEFAULT 0,
  paid_cents bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'open',
  issued_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  payment_id uuid NOT NULL REFERENCES payments(id) ON DELETE CASCADE,
  amount_cents bigint NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT refunds_amount_positive CHECK (amount_cents > 0)
);

CREATE TABLE IF NOT EXISTS commissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES venue_bookings(id) ON DELETE SET NULL,
  amount_cents bigint NOT NULL DEFAULT 0,
  percent numeric(5,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 5. CLIENTES E CRM
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS lead_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  source_id uuid REFERENCES lead_sources(id) ON DELETE SET NULL,
  name text NOT NULL,
  email citext,
  phone text,
  company text,
  interest text,
  status lead_status NOT NULL DEFAULT 'new',
  score int NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  estimated_budget_cents bigint,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  next_action_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS lead_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  activity_type text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS sales_pipeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  from_status lead_status,
  to_status lead_status NOT NULL,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS quotations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  title text NOT NULL,
  total_cents bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft',
  valid_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS customer_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES leads(id) ON DELETE SET NULL,
  channel text NOT NULL,
  summary text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS follow_up_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL,
  due_at timestamptz,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 6. INTELIGÊNCIA ARTIFICIAL
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS ai_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  name text NOT NULL,
  description text,
  category text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  is_active boolean NOT NULL DEFAULT true,
  allowed_tools text[] NOT NULL DEFAULT '{}'::text[],
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  monthly_usage_limit int,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT ai_agents_tenant_code_unique UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS ai_agent_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  status ai_task_status NOT NULL DEFAULT 'pending',
  priority int NOT NULL DEFAULT 5,
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  output jsonb,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_task_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES ai_tasks(id) ON DELETE CASCADE,
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'whatsapp',
  external_id text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title text NOT NULL,
  content text NOT NULL,
  source text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  task_id uuid REFERENCES ai_tasks(id) ON DELETE SET NULL,
  agent_id uuid REFERENCES ai_agents(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status ai_approval_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  tokens_in int NOT NULL DEFAULT 0,
  tokens_out int NOT NULL DEFAULT 0,
  cost_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS ai_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES ai_agents(id) ON DELETE CASCADE,
  period_month date NOT NULL,
  total_cost_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT ai_costs_tenant_agent_month_unique UNIQUE (tenant_id, agent_id, period_month)
);

-- ---------------------------------------------------------------------------
-- 7. MARKETING E REDES SOCIAIS
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name text NOT NULL,
  objective text,
  status text NOT NULL DEFAULT 'draft',
  start_at timestamptz,
  end_at timestamptz,
  budget_cents bigint DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS social_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  platform text NOT NULL,
  account_id text NOT NULL,
  account_name text,
  access_token_encrypted text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT social_accounts_tenant_platform_account_unique UNIQUE (tenant_id, platform, account_id)
);

CREATE TABLE IF NOT EXISTS social_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES marketing_campaigns(id) ON DELETE SET NULL,
  social_account_id uuid REFERENCES social_accounts(id) ON DELETE SET NULL,
  content text NOT NULL,
  status social_post_status NOT NULL DEFAULT 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  external_post_id text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS content_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  title text NOT NULL,
  publish_date date NOT NULL,
  platform text NOT NULL,
  status text NOT NULL DEFAULT 'planned',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS seo_metadata (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES tenants(id) ON DELETE CASCADE,
  page_path text NOT NULL,
  meta_title text,
  meta_description text,
  structured_data jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS marketing_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  event_date date NOT NULL,
  visitors int NOT NULL DEFAULT 0,
  leads int NOT NULL DEFAULT 0,
  conversions int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS campaign_performance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  impressions int NOT NULL DEFAULT 0,
  clicks int NOT NULL DEFAULT 0,
  conversions int NOT NULL DEFAULT 0,
  spend_cents bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 8. COMUNICAÇÃO
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS whatsapp_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  phone_number_id text NOT NULL,
  access_token_encrypted text NOT NULL,
  webhook_verify_token text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT whatsapp_accounts_tenant_phone_unique UNIQUE (tenant_id, phone_number_id)
);

CREATE TABLE IF NOT EXISTS whatsapp_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  template_name text NOT NULL,
  language_code text NOT NULL DEFAULT 'pt_BR',
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS whatsapp_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  whatsapp_account_id uuid REFERENCES whatsapp_accounts(id) ON DELETE SET NULL,
  conversation_id uuid REFERENCES ai_conversations(id) ON DELETE SET NULL,
  to_number text NOT NULL,
  message_type text NOT NULL,
  content text,
  direction text NOT NULL CHECK (direction IN ('inbound','outbound')),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  channel text NOT NULL,
  recipient text NOT NULL,
  subject text,
  status text NOT NULL DEFAULT 'sent',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  to_email citext NOT NULL,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- 9. SEGURANÇA E ADMINISTRAÇÃO
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  table_name text,
  record_id uuid,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS platform_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS tenant_api_integrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  provider text NOT NULL,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE TABLE IF NOT EXISTS system_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level text NOT NULL DEFAULT 'info',
  message text NOT NULL,
  source text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

-- ---------------------------------------------------------------------------
-- TRIGGERS updated_at
-- ---------------------------------------------------------------------------

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format($f$
      DROP TRIGGER IF EXISTS set_updated_at ON %I;
      CREATE TRIGGER set_updated_at
      BEFORE UPDATE ON %I
      FOR EACH ROW
      EXECUTE FUNCTION trigger_set_updated_at();
    $f$, t, t);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- FUNÇÕES TRANSACIONAIS
-- ---------------------------------------------------------------------------

-- Cria/ativa um tenant com as definições iniciais (apenas Super Admin ou serviço).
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

  RETURN v_tenant_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Reserva de stock transacional para venda/aluguer.
CREATE OR REPLACE FUNCTION fn_reserve_stock(
  p_product_id uuid,
  p_quantity int
)
RETURNS void AS $$
DECLARE
  v_current int;
BEGIN
  UPDATE products
  SET stock_quantity = stock_quantity - p_quantity,
      updated_at = clock_timestamp()
  WHERE id = p_product_id
    AND stock_quantity >= p_quantity
  RETURNING stock_quantity INTO v_current;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Stock insuficiente para o produto %.', p_product_id;
  END IF;

  INSERT INTO inventory (product_id, change_type, quantity_change, reason)
  VALUES (p_product_id, 'sale', -p_quantity, 'Reserva de stock');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Criação transacional de reserva de venue com exclusão de gama (impede sobreposição).
CREATE OR REPLACE FUNCTION fn_create_venue_booking(
  p_venue_id uuid,
  p_customer_id uuid,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_price_cents bigint DEFAULT 0,
  p_deposit_cents bigint DEFAULT 0,
  p_caucao_cents bigint DEFAULT 0,
  p_notes text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  v_booking_id uuid;
  v_tenant_id uuid;
BEGIN
  SELECT tenant_id INTO v_tenant_id FROM venues WHERE id = p_venue_id;
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Venue não encontrado.';
  END IF;

  INSERT INTO venue_bookings (tenant_id, venue_id, customer_id, status, start_at, end_at, price_cents, deposit_cents, caucao_cents, notes)
  VALUES (v_tenant_id, p_venue_id, p_customer_id, 'pending', p_start_at, p_end_at, p_price_cents, p_deposit_cents, p_caucao_cents, p_notes)
  RETURNING id INTO v_booking_id;

  INSERT INTO venue_booking_ranges (venue_id, tenant_id, periodo, status)
  VALUES (p_venue_id, v_tenant_id, tstzrange(p_start_at, p_end_at, '[)'), 'pending');

  RETURN v_booking_id;
EXCEPTION WHEN exclusion_violation THEN
  RAISE EXCEPTION 'Já existe uma reserva ativa para este venue no período solicitado.';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------------------------------------------------------------------------
-- VIEWS ANALÍTICAS
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW vw_tenant_dashboard AS
SELECT
  t.id AS tenant_id,
  t.name AS tenant_name,
  COUNT(DISTINCT p.id) FILTER (WHERE p.tenant_id IS NOT NULL) AS total_products,
  COUNT(DISTINCT v.id) FILTER (WHERE v.tenant_id IS NOT NULL) AS total_venues,
  COUNT(DISTINCT l.id) FILTER (WHERE l.tenant_id IS NOT NULL) AS total_leads,
  COUNT(DISTINCT at.id) FILTER (WHERE at.status IN ('pending','running','awaiting_approval')) AS ai_tasks_open,
  COUNT(DISTINCT at.id) FILTER (WHERE at.status = 'completed') AS ai_tasks_completed
FROM tenants t
LEFT JOIN products p ON p.tenant_id = t.id
LEFT JOIN venues v ON v.tenant_id = t.id
LEFT JOIN leads l ON l.tenant_id = t.id
LEFT JOIN ai_tasks at ON at.tenant_id = t.id
GROUP BY t.id, t.name;

CREATE OR REPLACE VIEW vw_ai_agent_metrics AS
SELECT
  a.id AS agent_id,
  a.tenant_id,
  a.name AS agent_name,
  a.category,
  a.is_active,
  COUNT(t.id) AS total_tasks,
  COUNT(t.id) FILTER (WHERE t.status = 'completed') AS completed_tasks,
  COUNT(t.id) FILTER (WHERE t.status = 'failed') AS failed_tasks,
  COUNT(t.id) FILTER (WHERE t.status = 'awaiting_approval') AS awaiting_approval,
  COALESCE(SUM(u.cost_cents), 0) AS total_cost_cents
FROM ai_agents a
LEFT JOIN ai_tasks t ON t.agent_id = a.id
LEFT JOIN ai_usage u ON u.agent_id = a.id
GROUP BY a.id, a.tenant_id, a.name, a.category, a.is_active;

CREATE OR REPLACE VIEW vw_marketing_performance AS
SELECT
  c.id AS campaign_id,
  c.tenant_id,
  c.name AS campaign_name,
  c.status,
  COALESCE(SUM(cp.impressions), 0) AS impressions,
  COALESCE(SUM(cp.clicks), 0) AS clicks,
  COALESCE(SUM(cp.conversions), 0) AS conversions,
  COALESCE(SUM(cp.spend_cents), 0) AS spend_cents
FROM marketing_campaigns c
LEFT JOIN campaign_performance cp ON cp.campaign_id = c.id
GROUP BY c.id, c.tenant_id, c.name, c.status;

-- ---------------------------------------------------------------------------
-- ÍNDICES ÚTEIS (além das PKs/UNIQUE já criadas)
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_products_tenant_published ON products(tenant_id, is_published);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_venues_tenant_published ON venues(tenant_id, is_published);
CREATE INDEX IF NOT EXISTS idx_venue_bookings_tenant_venue ON venue_bookings(tenant_id, venue_id);
CREATE INDEX IF NOT EXISTS idx_venue_bookings_range ON venue_bookings(tenant_id, venue_id, start_at, end_at);
CREATE INDEX IF NOT EXISTS idx_leads_tenant_status ON leads(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_ai_tasks_tenant_status ON ai_tasks(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_ai_tasks_agent ON ai_tasks(agent_id);
CREATE INDEX IF NOT EXISTS idx_orders_tenant_status ON orders(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_payments_tenant_status ON payments(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_whatsapp_messages_tenant ON whatsapp_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_tenant_created ON audit_logs(tenant_id, created_at);

-- Busca textual pública (produtos e venues publicados).
CREATE INDEX IF NOT EXISTS idx_products_search ON products USING gin(to_tsvector('portuguese', coalesce(name,'') || ' ' || coalesce(description,'')));
CREATE INDEX IF NOT EXISTS idx_venues_search ON venues USING gin(to_tsvector('portuguese', coalesce(name,'') || ' ' || coalesce(description,'')));

-- ---------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------

-- Tabelas globais (sem RLS ou leitura pública controlada): subscription_plans, roles, permissions, platform_settings.
-- Tabelas de auth (profiles) — geridas pelo Supabase Auth + política abaixo.

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_own ON profiles FOR ALL USING (auth.uid() = id);

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenants_visible_to_members ON tenants FOR SELECT
USING (is_platform_admin() OR id = current_tenant_id());
CREATE POLICY tenants_admin_all ON tenants FOR ALL USING (is_platform_admin());

ALTER TABLE tenant_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_members_own_tenant ON tenant_members FOR ALL
USING (is_platform_admin() OR tenant_id = current_tenant_id());

ALTER TABLE tenant_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_settings_own ON tenant_settings FOR ALL
USING (is_platform_admin() OR tenant_id = current_tenant_id());

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY subscriptions_own ON subscriptions FOR ALL
USING (is_platform_admin() OR tenant_id = current_tenant_id());

-- Políticas genéricas para tabelas tenant-owner (leitura/escrita apenas no tenant ativo; super admin tudo).
DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    -- Apenas tabelas que realmente têm tenant_id (evita tabelas de junção/de log).
    SELECT c.table_name
    FROM information_schema.columns c
    JOIN pg_tables pt
      ON pt.schemaname = 'public' AND pt.tablename = c.table_name
    WHERE c.table_schema = 'public'
      AND c.column_name = 'tenant_id'
      AND c.table_name NOT IN (
        'profiles','tenants','tenant_members','tenant_settings','subscriptions',
        'subscription_plans','roles','permissions','role_permissions','platform_settings',
        'audit_logs','system_logs'
      )
  LOOP
    EXECUTE format($f$
      ALTER TABLE %I ENABLE ROW LEVEL SECURITY;
      DROP POLICY IF EXISTS rls_tenant_isolation ON %I;
      CREATE POLICY rls_tenant_isolation ON %I
      FOR ALL
      USING (is_platform_admin() OR tenant_id = current_tenant_id());
    $f$, t, t, t);
  END LOOP;
END $$;

-- Políticas públicas de leitura apenas para conteúdo publicado (sem tenant_id obrigatório para visitantes).
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY products_public_read ON products FOR SELECT
USING (is_published = true);

ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
CREATE POLICY venues_public_read ON venues FOR SELECT
USING (is_published = true);

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY categories_public_read ON categories FOR SELECT
USING (is_active = true AND (tenant_id IS NULL OR tenant_id = current_tenant_id()));

ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
-- Leads públicos: apenas INSERT (formulário de contacto público). Leitura restrita ao tenant.
CREATE POLICY leads_public_insert ON leads FOR INSERT
WITH CHECK (true);

-- Comentários de documentação no esquema
COMMENT ON SCHEMA public IS 'Esquema multi-tenant do EVENTOS HUB. Isolamento por tenant_id e RLS.';
