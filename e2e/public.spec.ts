import { expect, test } from '@playwright/test'

// Sem Supabase configurado, as páginas públicas e as guardas de rota devem
// renderizar sem erros de runtime e mostrar estados vazios/explicativos.

test('landing pública mostra navegação e CTA', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('BOA PLATAFORMA')
  await expect(page.getByRole('navigation', { name: /navegação principal/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /explorar marketplace/i })).toBeVisible()
})

test('marketplace público renderiza filtros e estado vazio', async ({ page }) => {
  await page.goto('/marketplace')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Encontre materiais e equipamento')
  await expect(page.getByLabel('Pesquisar produtos')).toBeVisible()
})

test('salões públicos renderizam a listagem', async ({ page }) => {
  await page.goto('/saloes')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Salões e venues para eventos')
  await expect(page.getByLabel('Pesquisar espaços')).toBeVisible()
})

test('página para fornecedores abre o registo', async ({ page }) => {
  await page.goto('/para-fornecedores')
  await expect(page.getByRole('heading', { level: 1, name: /abra a sua operação de eventos/i })).toBeVisible()
  await expect(page.getByRole('link', { name: /criar conta gratuita/i })).toBeVisible()
})

test('rota de entrar mostra o formulário', async ({ page }) => {
  await page.goto('/entrar')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Aceda ao seu painel')
  await expect(page.getByLabel('Email')).toBeVisible()
})

test('área protegida explica que o Supabase não está configurado', async ({ page }) => {
  await page.goto('/app/nova-organizacao')
  await expect(page.getByRole('heading', { level: 1, name: /ligue a aplicação ao supabase/i })).toBeVisible()
  await expect(page.getByText(/configuração necessária/i)).toBeVisible()
})
