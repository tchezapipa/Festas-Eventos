-- ============================================================================
-- EVENTOS HUB — Migration 0006: Política de atualização da organização
-- Versão: 202611240006
-- Descrição:
--   * Permite que administradores do tenant editem a própria organização
--     (identidade, contactos, cor) sem privilégios de Super Admin.
--   * Semeia a permissão `tenant.manage` e mapeia-a para `tenant_admin`.
-- Idempotente: pode ser reaplicada.
-- ============================================================================

INSERT INTO permissions (key, description, resource, action)
VALUES ('tenant.manage', 'Gerir identidade e definições da organização', 'tenant', 'manage')
ON CONFLICT (key) DO UPDATE SET
  description = EXCLUDED.description,
  resource = EXCLUDED.resource,
  action = EXCLUDED.action;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key = 'tenant.manage'
WHERE r.name = 'tenant_admin'
ON CONFLICT DO NOTHING;

DROP POLICY IF EXISTS tenants_update_own ON tenants;
CREATE POLICY tenants_update_own ON tenants FOR UPDATE
USING (is_platform_admin() OR (id = current_tenant_id() AND has_tenant_permission('tenant.manage')))
WITH CHECK (is_platform_admin() OR id = current_tenant_id());

COMMENT ON POLICY tenants_update_own ON tenants IS 'Administradores do tenant podem atualizar a própria organização.';
