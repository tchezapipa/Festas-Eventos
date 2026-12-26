-- ============================================================================
-- EVENTOS HUB — Migration 0005: Programa de indicações (referrals)
-- Versão: 202611240005
-- Descrição:
--   * Tabelas `referrals` e `referral_rewards` por tenant, com RLS.
--   * Permissão `referrals.manage` e respetivo mapeamento de papéis.
--   * RPC `fn_register_referral_conversion` para converter uma indicação e
--     criar a recompensa de forma transacional.
--   * View `vw_referral_performance` por tenant.
-- Idempotente: pode ser reaplicada.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. TABELAS
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  code text NOT NULL,
  referrer_customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  referrer_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  referred_name text NOT NULL,
  referred_email citext,
  referred_phone text,
  reward_percent numeric(5,2) NOT NULL DEFAULT 5,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','registered','qualified','converted','rewarded','expired','cancelled')),
  source text,
  notes text,
  converted_order_id uuid REFERENCES orders(id) ON DELETE SET NULL,
  converted_booking_id uuid REFERENCES venue_bookings(id) ON DELETE SET NULL,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT referrals_reward_percent_range CHECK (reward_percent >= 0 AND reward_percent <= 100),
  CONSTRAINT referrals_tenant_code_unique UNIQUE (tenant_id, code),
  CONSTRAINT referrals_referred_name_not_blank CHECK (length(trim(referred_name)) > 0)
);

CREATE TABLE IF NOT EXISTS referral_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  referral_id uuid NOT NULL REFERENCES referrals(id) ON DELETE CASCADE,
  amount_cents bigint NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','paid','cancelled')),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  paid_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT referral_rewards_amount_non_negative CHECK (amount_cents >= 0)
);

CREATE INDEX IF NOT EXISTS idx_referrals_tenant_status ON referrals(tenant_id, status);
CREATE INDEX IF NOT EXISTS idx_referrals_tenant_created ON referrals(tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_rewards_tenant_status ON referral_rewards(tenant_id, status);

-- ---------------------------------------------------------------------------
-- 2. TRIGGERS updated_at
-- ---------------------------------------------------------------------------

DROP TRIGGER IF EXISTS set_updated_at ON referrals;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON referrals
FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

DROP TRIGGER IF EXISTS set_updated_at ON referral_rewards;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON referral_rewards
FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------------

ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS referrals_tenant_isolation ON referrals;
CREATE POLICY referrals_tenant_isolation ON referrals FOR ALL
USING (is_platform_admin() OR tenant_id = current_tenant_id())
WITH CHECK (is_platform_admin() OR tenant_id = current_tenant_id());

ALTER TABLE referral_rewards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS referral_rewards_tenant_isolation ON referral_rewards;
CREATE POLICY referral_rewards_tenant_isolation ON referral_rewards FOR ALL
USING (is_platform_admin() OR tenant_id = current_tenant_id())
WITH CHECK (is_platform_admin() OR tenant_id = current_tenant_id());

-- ---------------------------------------------------------------------------
-- 4. PERMISSÕES
-- ---------------------------------------------------------------------------

INSERT INTO permissions (key, description, resource, action)
VALUES ('referrals.manage', 'Gerir programa de indicações e recompensas', 'referrals', 'manage')
ON CONFLICT (key) DO UPDATE SET
  description = EXCLUDED.description,
  resource = EXCLUDED.resource,
  action = EXCLUDED.action;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key = 'referrals.manage'
WHERE r.name IN ('tenant_admin','commercial_manager','marketing_manager')
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------------
-- 5. CONVERSÃO TRANSACIONAL
-- ---------------------------------------------------------------------------

-- Converte uma indicação e cria a recompensa pendente.
-- Regras:
--   * o utilizador tem de ser membro ativo do tenant;
--   * a indicação tem de estar num estado convertível;
--   * uma indicação não pode ser convertida duas vezes.
CREATE OR REPLACE FUNCTION fn_register_referral_conversion(
  p_referral_id uuid,
  p_amount_cents bigint DEFAULT 0,
  p_order_id uuid DEFAULT NULL,
  p_booking_id uuid DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS uuid AS $$
DECLARE
  v_referral referrals%ROWTYPE;
  v_reward_id uuid;
BEGIN
  IF NOT (is_platform_admin() OR has_tenant_permission('referrals.manage')) THEN
    RAISE EXCEPTION 'Sem permissão para gerir indicações.';
  END IF;

  SELECT * INTO v_referral FROM referrals WHERE id = p_referral_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Indicação não encontrada.';
  END IF;

  IF NOT is_platform_admin() AND v_referral.tenant_id <> current_tenant_id() THEN
    RAISE EXCEPTION 'Indicação de outra organização.';
  END IF;

  IF v_referral.status NOT IN ('pending','registered','qualified') THEN
    RAISE EXCEPTION 'A indicação não pode ser convertida no estado atual (%).', v_referral.status;
  END IF;

  IF p_amount_cents < 0 THEN
    RAISE EXCEPTION 'O valor da recompensa não pode ser negativo.';
  END IF;

  UPDATE referrals
  SET status = 'converted',
      converted_order_id = p_order_id,
      converted_booking_id = p_booking_id,
      updated_at = clock_timestamp()
  WHERE id = p_referral_id;

  INSERT INTO referral_rewards (tenant_id, referral_id, amount_cents, status, notes)
  VALUES (v_referral.tenant_id, p_referral_id, p_amount_cents, 'pending', p_notes)
  RETURNING id INTO v_reward_id;

  RETURN v_reward_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ---------------------------------------------------------------------------
-- 6. VIEW ANALÍTICA
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW vw_referral_performance AS
SELECT
  r.tenant_id,
  count(*) AS total_referrals,
  count(*) FILTER (WHERE r.status = 'converted' OR r.status = 'rewarded') AS converted_referrals,
  count(*) FILTER (WHERE r.status = 'pending') AS pending_referrals,
  coalesce(sum(rw.amount_cents) FILTER (WHERE rw.status = 'paid'), 0) AS paid_reward_cents,
  coalesce(sum(rw.amount_cents) FILTER (WHERE rw.status = 'pending'), 0) AS pending_reward_cents
FROM referrals r
LEFT JOIN referral_rewards rw ON rw.referral_id = r.id
GROUP BY r.tenant_id;

COMMENT ON TABLE referrals IS 'Indicações de clientes por tenant; código único por tenant e estado do funil.';
COMMENT ON TABLE referral_rewards IS 'Recompensas geradas por indicações convertidas; pagamento apenas após aprovação.';
COMMENT ON FUNCTION fn_register_referral_conversion(uuid, bigint, uuid, uuid, text) IS 'Converte uma indicação e cria a recompensa pendente de forma transacional.';
