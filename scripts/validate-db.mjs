// Valida as migrations do Supabase num Postgres real (PGlite/WASM) sem Docker.
// Uso: node scripts/validate-db.mjs
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'
import { citext } from '@electric-sql/pglite/contrib/citext'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'

const migrationsDir = join(process.cwd(), 'supabase', 'migrations')

const USER_ID = '00000000-0000-0000-0000-000000000001'

function assert(condition, message) {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`)
}

const db = await PGlite.create({ extensions: { citext, pgcrypto, btree_gist } })

try {
  // Stub mínimo do Supabase Auth para as migrations poderem referenciar auth.users/auth.uid().
  await db.exec(`
    CREATE SCHEMA IF NOT EXISTS auth;
    CREATE TABLE IF NOT EXISTS auth.users (
      id uuid PRIMARY KEY,
      email text,
      raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
    );
    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS uuid AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid;
    $$ LANGUAGE sql STABLE;
  `)

  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith('.sql')).sort()
  for (const file of files) {
    const sql = await readFile(join(migrationsDir, file), 'utf8')
    process.stdout.write(`→ ${file}\n`)
    await db.exec(sql)
  }

  // Autentica como o primeiro utilizador (bootstrap de Super Admin).
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${USER_ID}', false);`)
  await db.exec(`
    INSERT INTO auth.users (id, email, raw_user_meta_data)
    VALUES ('${USER_ID}', 'admin@eventos.ao', '{"full_name":"Admin Teste"}'::jsonb);
  `)

  const profile = await db.query(`SELECT id, full_name, is_platform_admin FROM profiles WHERE id = '${USER_ID}';`)
  assert(profile.rows.length === 1, 'trigger handle_new_user deve criar o profile')
  assert(profile.rows[0].is_platform_admin === true, 'primeiro utilizador deve ser Super Admin')
  assert(profile.rows[0].full_name === 'Admin Teste', 'full_name deve vir de raw_user_meta_data')

  const roles = await db.query(`SELECT count(*)::int AS total FROM roles;`)
  const permissions = await db.query(`SELECT count(*)::int AS total FROM permissions;`)
  const plans = await db.query(`SELECT count(*)::int AS total FROM subscription_plans;`)
  assert(roles.rows[0].total >= 5, 'roles base devem ser semeados')
  assert(permissions.rows[0].total >= 12, 'permissões base devem ser semeadas')
  assert(plans.rows[0].total >= 4, 'planos de subscrição devem ser semeados')

  const tenantResult = await db.query(`SELECT fn_create_tenant('Organização Teste', 'organizacao-teste', 'professional') AS tenant_id;`)
  const tenantId = tenantResult.rows[0].tenant_id
  assert(tenantId, 'fn_create_tenant deve devolver o id do tenant')

  const membership = await db.query(`SELECT role_id, status FROM tenant_members WHERE tenant_id = '${tenantId}' AND user_id = '${USER_ID}';`)
  assert(membership.rows.length === 1 && membership.rows[0].status === 'active', 'criador deve ser membro ativo')

  const agents = await db.query(`SELECT count(*)::int AS total FROM ai_agents WHERE tenant_id = '${tenantId}';`)
  assert(agents.rows[0].total === 10, `devem ser provisionados 10 agentes de IA (obtido ${agents.rows[0].total})`)

  const subscription = await db.query(`SELECT s.status, p.key FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id WHERE s.tenant_id = '${tenantId}';`)
  assert(subscription.rows.length === 1 && subscription.rows[0].key === 'professional', 'subscrição deve usar o plano escolhido')

  const settings = await db.query(`SELECT plan_key FROM tenant_settings WHERE tenant_id = '${tenantId}';`)
  assert(settings.rows[0].plan_key === 'professional', 'tenant_settings deve refletir o plano')

  const referral = await db.query(`
    INSERT INTO referrals (tenant_id, code, referred_name, referred_email, reward_percent, status)
    VALUES ('${tenantId}', 'EH-TESTE123', 'Cliente Indicado', 'cliente@example.ao', 5, 'qualified')
    RETURNING id;
  `)
  const referralId = referral.rows[0].id
  const reward = await db.query(`SELECT fn_register_referral_conversion('${referralId}', 250000, NULL, NULL, 'Teste automático') AS reward_id;`)
  assert(reward.rows[0].reward_id, 'conversão deve criar recompensa')

  const referralAfter = await db.query(`SELECT status FROM referrals WHERE id = '${referralId}';`)
  assert(referralAfter.rows[0].status === 'converted', 'indicação deve ficar convertida')

  const rewardRow = await db.query(`SELECT amount_cents, status FROM referral_rewards WHERE referral_id = '${referralId}';`)
  assert(rewardRow.rows.length === 1 && Number(rewardRow.rows[0].amount_cents) === 250000, 'recompensa deve ter o valor correto')
  assert(rewardRow.rows[0].status === 'pending', 'recompensa deve ficar pendente de aprovação')

  // A exclusão de gama deve impedir reservas sobrepostas do mesmo venue.
  const venue = await db.query(`
    INSERT INTO venues (tenant_id, name, slug, max_capacity, price_full_day_cents, is_published)
    VALUES ('${tenantId}', 'Salão Teste', 'salao-teste', 100, 500000, true)
    RETURNING id;
  `)
  const venueId = venue.rows[0].id
  const customer = await db.query(`
    INSERT INTO customers (tenant_id, name) VALUES ('${tenantId}', 'Cliente Teste') RETURNING id;
  `)
  await db.query(`SELECT fn_create_venue_booking('${venueId}', '${customer.rows[0].id}', '2026-12-01T10:00:00Z', '2026-12-01T18:00:00Z', 500000, 0, 0, NULL);`)

  let overlapBlocked = false
  try {
    await db.query(`SELECT fn_create_venue_booking('${venueId}', '${customer.rows[0].id}', '2026-12-01T17:00:00Z', '2026-12-01T23:00:00Z', 500000, 0, 0, NULL);`)
  } catch (error) {
    overlapBlocked = String(error?.message ?? error).includes('reserva ativa')
  }
  assert(overlapBlocked, 'reserva sobreposta do mesmo venue deve ser rejeitada')

  console.log('\n✅ Migrations aplicadas e verificadas:')
  console.log(`   roles=${roles.rows[0].total} permissions=${permissions.rows[0].total} plans=${plans.rows[0].total}`)
  console.log(`   tenant=${tenantId}`)
  console.log(`   agentes=${agents.rows[0].total} subscrição=${subscription.rows[0].key}`)
  // Stock: reserva transacional e proteção contra stock negativo.
  const product = await db.query(`
    INSERT INTO products (tenant_id, name, slug, sku, commercial_model, sale_price_cents, stock_quantity, is_published)
    VALUES ('${tenantId}', 'Balões Teste', 'baloes-teste', 'SKU-001', 'sale', 10000, 5, true)
    RETURNING id;
  `)
  const productId = product.rows[0].id
  await db.query(`SELECT fn_reserve_stock('${productId}', 2);`)
  let stock = await db.query(`SELECT stock_quantity FROM products WHERE id = '${productId}';`)
  assert(stock.rows[0].stock_quantity === 3, 'fn_reserve_stock deve reduzir o stock')

  let stockBlocked = false
  try {
    await db.query(`SELECT fn_reserve_stock('${productId}', 10);`)
  } catch (error) {
    stockBlocked = String(error?.message ?? error).includes('Stock insuficiente')
  }
  assert(stockBlocked, 'stock insuficiente deve ser rejeitado')
  stock = await db.query(`SELECT stock_quantity FROM products WHERE id = '${productId}';`)
  assert(stock.rows[0].stock_quantity === 3, 'stock não deve mudar após falha')

  // Multi-tenant: segundo utilizador cria e ativa o seu próprio tenant.
  const USER2_ID = '00000000-0000-0000-0000-000000000002'
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${USER2_ID}', false);`)
  await db.exec(`INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ('${USER2_ID}', 'fornecedor@eventos.ao', '{}'::jsonb);`)
  const tenant2Result = await db.query(`SELECT fn_create_tenant('Fornecedor Dois', 'fornecedor-dois', 'starter') AS tenant_id;`)
  const tenant2Id = tenant2Result.rows[0].tenant_id
  assert(tenant2Id && tenant2Id !== tenantId, 'segundo tenant deve ser distinto')

  const ctx2 = await db.query(`SELECT current_tenant_id() AS tenant_id;`)
  assert(ctx2.rows[0].tenant_id === tenant2Id, 'current_tenant_id deve devolver o tenant do utilizador 2')

  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${USER_ID}', false);`)
  const ctx1 = await db.query(`SELECT current_tenant_id() AS tenant_id;`)
  assert(ctx1.rows[0].tenant_id === tenantId, 'current_tenant_id deve continuar isolado para o utilizador 1')

  await db.query(`SELECT fn_set_active_tenant('${tenantId}');`)
  const ctx1b = await db.query(`SELECT current_tenant_id() AS tenant_id;`)
  assert(ctx1b.rows[0].tenant_id === tenantId, 'fn_set_active_tenant deve fixar o tenant ativo')

  const agents2 = await db.query(`SELECT count(*)::int AS total FROM ai_agents WHERE tenant_id = '${tenant2Id}';`)
  assert(agents2.rows[0].total === 10, 'segundo tenant também deve ter 10 agentes de IA')

  console.log('   conversão de indicação e bloqueio de reservas sobrepostas OK')
  console.log('   stock transacional e isolamento multi-tenant OK')
} finally {
  await db.close()
}
