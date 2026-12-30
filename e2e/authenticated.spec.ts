import { test, expect } from '@playwright/test'

/**
 * Testes E2E autenticados — fluxo completo do EVENTOS HUB.
 * Requer: Supabase rodando (local ou produção) com VITE_SUPABASE_URL e
 * VITE_SUPABASE_ANON_KEY configurados.
 *
 * Para rodar localmente:
 *   npx playwright test e2e/authenticated.spec.ts --headed
 */

test.describe('Fluxo autenticado — EVENTOS HUB', () => {
  test('registro → onboarding → criar produto → reserva → pagamento → CRM → indicação → aprovação IA', async ({ page }) => {
    // 1. Acessar página de registro
    await page.goto('/registar')
    await expect(page).toHaveURL(/.*registar/)

    // 2. Preencher formulário de registro
    await page.fill('input[type="email"]', 'teste@example.com')
    await page.fill('input[type="password"]', 'Teste@123456')
    await page.fill('input[name="fullName"]', 'Usuário Teste')
    await page.click('button[type="submit"]')

    // 3. Aguardar redirecionamento para onboarding
    await page.waitForURL(/.*nova-organizacao/)
    await expect(page.locator('h1')).toContainText('nova organização')

    // 4. Preencher onboarding da organização
    await page.fill('input[name="name"]', 'Organização Teste')
    await page.fill('input[name="slug"]', 'organizacao-teste')
    await page.click('button[type="submit"]')

    // 5. Aguardar redirecionamento para dashboard
    await page.waitForURL(/.*app/)
    await expect(page.locator('h1')).toContainText('Dashboard')

    // 6. Navegar para catálogo e criar produto
    await page.click('a[href="/app/catalogo"]')
    await page.click('text=Criar produto')
    await page.fill('input[name="name"]', 'Salão de Festas Teste')
    await page.fill('input[name="price_cents"]', '150000')
    await page.click('button[type="submit"]')

    // 7. Verificar produto listado
    await expect(page.locator('text=Salão de Festas Teste')).toBeVisible()

    // 8. Navegar para reservas e criar reserva
    await page.click('a[href="/app/reservas"]')
    await page.click('text=Nova reserva')
    await page.fill('input[name="start_at"]', '2027-01-15T10:00')
    await page.fill('input[name="end_at"]', '2027-01-15T18:00')
    await page.click('button[type="submit"]')

    // 9. Verificar reserva criada
    await expect(page.locator('text=Reserva confirmada')).toBeVisible()

    // 10. Navegar para pagamentos
    await page.click('a[href="/app/pagamentos"]')
    await expect(page.locator('text=Pagamento processado')).toBeVisible()

    // 11. Navegar para CRM
    await page.click('a[href="/app/crm"]')
    await page.click('text=Novo lead')
    await page.fill('input[name="name"]', 'Cliente Teste')
    await page.fill('input[name="email"]', 'cliente@teste.com')
    await page.click('button[type="submit"]')

    // 12. Verificar lead criado
    await expect(page.locator('text=Cliente Teste')).toBeVisible()

    // 13. Navegar para indicações
    await page.click('a[href="/app/referrals"]')
    await page.fill('input[name="referred_email"]', 'indicado@teste.com')
    await page.click('button[type="submit"]')
    await expect(page.locator('text=Indicação registrada')).toBeVisible()

    // 14. Navegar para IA e criar tarefa
    await page.click('a[href="/app/ia"]')
    await page.click('text=Criar tarefa')
    await page.fill('input[name="objective"]', 'Criar campanha de marketing')
    await page.click('button[type="submit"]')

    // 15. Verificar tarefa criada e aguardar aprovação
    await expect(page.locator('text=Tarefa criada')).toBeVisible()
  })

  test('acesso negado sem autenticação', async ({ page }) => {
    // Tentar acessar rota protegida sem login
    await page.goto('/app/admin')
    await expect(page).toHaveURL(/.*entrar/)
  })
})
