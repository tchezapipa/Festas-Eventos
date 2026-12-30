# 🚀 Guia de Deploy — EVENTOS HUB SaaS Platform

## Visão Geral

O EVENTOS HUB é uma aplicação **React + TypeScript + Vite + Tailwind** que se conecta ao **Supabase**. O build de produção é servido via **Nginx** em um container **Docker**.

O código está versionado em: https://github.com/tchezapipa/Festas-Eventos

---

## 1. Pré-requisitos

Antes de começar, certifique-se de ter:

- [ ] **Node.js >= 22** (para desenvolvimento local)
- [ ] **Docker e Docker Compose** (para deploy em containers)
- [ ] **Supabase CLI** (opcional, para aplicar migrations localmente)
- [ ] **Conta no Supabase** com projeto criado
- [ ] **Conta no GitHub** com acesso ao repositório `tchezapipa/Festas-Eventos`

---

## 2. Variáveis de Ambiente

### 2.1 Frontend (variáveis `VITE_*` — embutidas no bundle em tempo de build)

Crie um arquivo `.env` na raiz do projeto (não commite valores reais):

```bash
cp .env.example .env
```

Edite o `.env` com seus valores reais:

```env
# Supabase (obrigatório para auth e dados)
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-key-publica

# Aplicação
VITE_APP_URL=https://seu-dominio.com
VITE_APP_NAME=EVENTOS HUB
```

> ⚠️ O `.env` está no `.gitignore` e no `.dockerignore`. Nunca commite valores reais.

### 2.2 Edge Functions do Supabase (segredos — NÃO vão no frontend)

Configure via Supabase CLI ou Dashboard do Supabase:

```bash
supabase login
supabase secrets set AI_PROVIDER_API_KEY="sk-..."
supabase secrets set AI_PROVIDER_BASE_URL="https://api.example.com/v1"
supabase secrets set AI_PROVIDER_MODEL="..."
supabase secrets set EMAIL_API_KEY="re_resend_key_..."
supabase secrets set EMAIL_FROM_ADDRESS="noreply@seudominio.com"
supabase secrets set WHATSAPP_ACCESS_TOKEN="..."
supabase secrets set WHATSAPP_PHONE_NUMBER_ID="..."
supabase secrets set WHATSAPP_WEBHOOK_VERIFY_TOKEN="..."
supabase secrets set PAYMENT_WEBHOOK_SECRET="..."
supabase secrets set PAYMENT_API_KEY="..."
```

### 2.3 GitHub Secrets (para CI/CD)

No GitHub: **Settings → Secrets and variables → Actions → Repository secrets**

Adicione os seguintes secrets (usados no job `deploy` para buildar a imagem Docker):

| Secret | Exemplo | Para quê |
|--------|---------|----------|
| `VITE_SUPABASE_URL` | `https://seu-projeto.supabase.co` | Build do frontend (embutido no bundle) |
| `VITE_SUPABASE_ANON_KEY` | `seu-anon-key-publico` | Build do frontend (embutido no bundle) |
| `VITE_APP_URL` | `https://eventos-hub.com` | Build do frontend |
| `VITE_APP_NAME` | `EVENTOS HUB` | Build do frontend |

> 💡 Variáveis de **Repository Variables** (não secretas) podem ser usadas como valores padrão no CI, mas para produção use **Secrets** com valores reais.

---

## 3. Build Local de Produção

```bash
# 1. Instale dependências
npm ci

# 2. Copie e edite o ambiente
cp .env.example .env
# Edite .env com VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, etc.

# 3. Execute typecheck e testes (obrigatório antes do build)
npm run typecheck
npm run test

# 4. Execute o build de produção
npm run build

# 5. (Opcional) Preview local — NÃO use em produção
npm run preview
```

O build gera a pasta `dist/` pronta para ser servida por qualquer servidor estático ou container Nginx.

---

## 4. Deploy com Docker

### 4.1 Build da imagem

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://seu-projeto.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=sua-anon-key \
  --build-arg VITE_APP_URL=https://seu-dominio.com \
  --build-arg VITE_APP_NAME=EVENTOS HUB \
  -t eventos-hub:latest .
```

### 4.2 Executar o container

```bash
docker run -d \
  -p 80:80 \
  --name eventos-hub \
  --restart unless-stopped \
  eventos-hub:latest
```

A aplicação estará disponível em `http://localhost`.

### 4.3 Verificar se está rodando

```bash
# Verificar se o container está ativo
docker ps | grep eventos-hub

# Verificar logs
docker logs -f eventos-hub

# Health check (Nginx responde em http://127.0.0.1/)
curl -f http://localhost/ && echo "OK" || echo "FALHA"
```

### 4.4 Deploy com Docker Compose (recomendado)

Crie um `.env` na raiz:

```env
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-key-publica
VITE_APP_URL=http://localhost
VITE_APP_NAME=EVENTOS HUB
```

Execute:

```bash
docker-compose up -d
```

A aplicação estará disponível em `http://localhost`.

---

## 5. Deploy via GitHub Actions (CI/CD)

O workflow `.github/workflows/ci.yml` inclui **4 jobs**:

| Job | Propósito | Executa em |
|-----|-----------|------------|
| `quality` | typecheck, lint, testes (32/32), validação de migrations, build | Todo push/PR |
| `e2e-public` | Testes Playwright das rotas públicas (6/6) | Todo push/PR |
| `e2e-authenticated` | Testes Playwright do fluxo completo autenticado | Todo push/PR |
| `deploy` | Build e push da imagem Docker para `ghcr.io` | Apenas push para `main` |

### 5.1 Configurar GitHub Secrets

Vá em **Settings → Secrets and variables → Actions → Repository secrets** e adicione:

| Secret | Valor |
|--------|-------|
| `VITE_SUPABASE_URL` | URL do Supabase de produção |
| `VITE_SUPABASE_ANON_KEY` | Chave pública anônima do Supabase |
| `VITE_APP_URL` | URL pública da aplicação |
| `VITE_APP_NAME` | Nome da aplicação |

### 5.2 Como o deploy funciona

1. Você faz push para `main`
2. O job `quality` roda typecheck, lint, testes e build
3. O job `e2e-public` roda testes Playwright das rotas públicas
4. O job `e2e-authenticated` roda testes Playwright do fluxo autenticado
5. Se tudo passar, o job `deploy` builda a imagem Docker e faz push para:
   ```
   ghcr.io/tchezapipa/festas-eventos:latest
   ```

### 5.3 Executar E2E localmente

```bash
# E2E públicas (não requer autenticação)
npm run e2e

# E2E autenticadas (requer Supabase configurado)
VITE_SUPABASE_URL=sua-url VITE_SUPABASE_ANON_KEY=sua-chave \
  npx playwright test e2e/authenticated.spec.ts --headed
```

---

## 6. Banco de Dados (Supabase)

As migrations estão em `supabase/migrations/`:

```
202611240001_core_schema.sql
202611240002_ai_agent_templates.sql
202611240003_add_requires_approval_to_ai_agents.sql
202611240004_seed_and_onboarding.sql
202611240005_referrals.sql
202611240006_tenant_admin_policy.sql
```

### 6.1 Validar migrations localmente (sem Docker)

```bash
npm run db:validate
```

Usa PGlite/WASM para aplicar as migrations e validar o schema sem precisar de Docker.

### 6.2 Aplicar em Supabase de produção

**Opção A — Supabase CLI (requer Docker):**

```bash
supabase login
supabase start
supabase db push
```

**Opção B — Supabase Dashboard (sem Docker):**

1. Acesse o projeto no [Supabase Dashboard](https://app.supabase.com)
2. Vá em **SQL Editor**
3. Cole o conteúdo de cada migration em ordem (0001 → 0006)
4. Execute cada uma

### 6.3 Verificar se foi aplicado

```bash
supabase db status
```

---

## 7. Edge Functions do Supabase

As funções estão em `supabase/functions/`:

| Função | Propósito | JWT necessário |
|--------|-----------|----------------|
| `ai-orchestrator` | Orquestração de tarefas de IA, aprovações | ✅ Sim |
| `send-email` | Envio de email via Resend | ✅ Sim |
| `whatsapp-send` | Envio WhatsApp Cloud API | ✅ Sim |
| `whatsapp-webhook` | Webhook inbound WhatsApp (Meta) | ❌ Não |
| `payment-webhook` | Webhook de pagamento (HMAC) | ❌ Não |
| `ai-*` (10 funções) | Agentes especializados de IA | ✅ Sim |

### Configurar segredos das Edge Functions

```bash
supabase secrets set AI_PROVIDER_API_KEY=...
supabase secrets set EMAIL_API_KEY=...
supabase secrets set WHATSAPP_ACCESS_TOKEN=...
supabase secrets set PAYMENT_WEBHOOK_SECRET=...
# etc.
```

### Configurar webhooks externos

Após deploy, configure as URLs dos webhooks nos provedores externos:

- **WhatsApp (Meta)**: `https://seu-supabase.supabase.co/functions/v1/whatsapp-webhook`
- **Pagamentos**: `https://seu-supabase.supabase.co/functions/v1/payment-webhook`

---

## 8. Variáveis Necessárias por Funcionalidade

| Funcionalidade | Variáveis Frontend (`VITE_*`) | Variáveis Edge Function (Supabase Secrets) |
|---------------|------------------------------|-------------------------------------------|
| Auth / Multi-tenant | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | — |
| IA / Agentes | — | `AI_PROVIDER_API_KEY`, `AI_PROVIDER_BASE_URL`, `AI_PROVIDER_MODEL` |
| Email | — | `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS` |
| WhatsApp | — | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_WEBHOOK_VERIFY_TOKEN` |
| Pagamentos | — | `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_API_KEY` |

> ℹ️ `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` são necessárias para **todas** as funcionalidades que acessam o Supabase, não apenas Auth.

---

## 9. Checklist Pré-Deploy

- [ ] `.env` criado com valores reais (não commitar)
- [ ] `VITE_SUPABASE_URL` aponta para projeto Supabase de produção
- [ ] `VITE_SUPABASE_ANON_KEY` é a chave pública correta
- [ ] Migrations aplicadas no Supabase de produção (6 arquivos)
- [ ] Secrets das Edge Functions configurados (Resend, WhatsApp, IA, pagamento)
- [ ] GitHub Secrets configurados para CI/CD
- [ ] `npm run typecheck` passa
- [ ] `npm run test` passa (32/32)
- [ ] `npm run e2e` passa (6/6 rotas públicas)
- [ ] `npx playwright test e2e/authenticated.spec.ts` passa (se Supabase configurado)
- [ ] `npm run db:validate` passa
- [ ] `npm run build` passa
- [ ] Domínio/DNS configurado (se aplicável)

---

## 10. Monitoramento e Operações

### 10.1 Health Check

O container Nginx inclui um health check automático:

```bash
curl -f http://localhost/ && echo "OK" || echo "FALHA"
```

### 10.2 Logs

```bash
# Docker
docker logs -f eventos-hub

# Docker Compose
docker-compose logs -f
```

### 10.3 Headers de Segurança (Nginx)

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`

### 10.4 Cache

- Assets em `/assets/` são cacheados por 1 ano (imutáveis)
- Rotas SPA usam `no-cache`

---

## 11. Suporte e Solução de Problemas

| Problema | Causa provável | Solução |
|----------|---------------|---------|
| Build falha com "Supabase não está configurado" | `VITE_SUPABASE_URL` ou `VITE_SUPABASE_ANON_KEY` não definidos ou são placeholders | Configure `.env` com valores reais |
| Edge Function retorna 503 | Credenciais não configuradas | Execute `supabase secrets set ...` |
| Container não inicia | Porta 80 já em uso | Mude o mapeamento de porta: `-p 8080:80` |
| CI/CD falha no deploy | Secrets do GitHub não configurados | Adicione secrets em Settings → Actions |

Se o build falhar por falta de variáveis, o `src/lib/env.ts` detecta placeholders e `src/lib/supabase.ts` lança um erro claro: *"Supabase não está configurado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY."*

---

## Arquivos relacionados

| Arquivo | Propósito |
|---------|-----------|
| `.env.example` | Exemplo de variáveis de ambiente |
| `.env` | Suas variáveis reais (não commitar) |
| `.github/SECRETS.example.md` | Guia de secrets para GitHub e Supabase |
| `.github/workflows/ci.yml` | Pipeline de CI/CD |
| `Dockerfile` | Build da imagem de produção |
| `docker-compose.yml` | Orquestração local com Docker |
| `nginx.conf` | Configuração do servidor web |
| `supabase/migrations/` | Migrations do banco de dados |
| `supabase/functions/` | Edge Functions do Supabase |
| `DEPLOY.md` | Este documento |
| `resumo_final.txt` | Resumo final do projeto |

---

*Última atualização: Dezembro 2026*
