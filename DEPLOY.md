# 🚀 Guia de Deploy — EVENTOS HUB

## Visão Geral

O EVENTOS HUB é uma aplicação React + Vite + Tailwind que se conecta ao Supabase. O build de produção é servido via Nginx em um container Docker.

## 1. Variáveis de Ambiente

### Frontend (variáveis `VITE_*` — embutidas no bundle em tempo de build)

Crie um arquivo `.env` na raiz do projeto (copie de `.env.example`):

```
VITE_SUPABASE_URL=https://seu-projeto.supabase.co
VITE_SUPABASE_ANON_KEY=sua-anon-key-publica
VITE_APP_URL=https://seu-dominio.com
VITE_APP_NAME=EVENTOS HUB
```

> ⚠️ Nunca commite valores reais no `.env`. O `.env` está no `.gitignore` e no `.dockerignore`.

### Edge Functions do Supabase (segredos — configurar via Supabase CLI ou Dashboard)

Estes NÃO vão no frontend. Configure via `supabase secrets` ou no Dashboard do Supabase:

```
supabase secrets set AI_PROVIDER_API_KEY=sk-...
supabase secrets set WHATSAPP_ACCESS_TOKEN=...
supabase secrets set WHATSAPP_PHONE_NUMBER_ID=...
supabase secrets set WHATSAPP_WEBHOOK_VERIFY_TOKEN=...
supabase secrets set EMAIL_API_KEY=re_resend_key_...
supabase secrets set PAYMENT_WEBHOOK_SECRET=...
```

### Variáveis de CI/CD (GitHub Secrets)

Configure no repositório GitHub (Settings → Secrets and variables → Actions):

| Secret | Descrição |
|--------|-----------|
| `VITE_SUPABASE_URL` | URL do projeto Supabase de produção |
| `VITE_SUPABASE_ANON_KEY` | Chave pública anônima do Supabase |
| `VITE_APP_URL` | URL pública da aplicação (ex: https://eventos-hub.com) |
| `VITE_APP_NAME` | Nome da aplicação (ex: EVENTOS HUB) |

### Variáveis de CI/CD (GitHub Variables — não secretas, mas úteis)

| Variable | Valor padrão |
|----------|-------------|
| `VITE_SUPABASE_URL` | https://example.supabase.co |
| `VITE_SUPABASE_ANON_KEY` | ci-placeholder-key |
| `VITE_APP_URL` | http://localhost:5173 |
| `VITE_APP_NAME` | EVENTOS HUB |

## 2. Build Local de Produção

```bash
# 1. Copie o exemplo de ambiente
cp .env.example .env

# 2. Edite o .env com seus valores reais
# (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, etc.)

# 3. Execute o build
npm run build

# 4. Preview local
npm run preview
```

## 3. Deploy com Docker

### Build da imagem

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://seu-projeto.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=sua-anon-key \
  --build-arg VITE_APP_URL=https://seu-dominio.com \
  --build-arg VITE_APP_NAME=EVENTOS HUB \
  -t eventos-hub:latest .
```

### Executar o container

```bash
docker run -d -p 80:80 --name eventos-hub eventos-hub:latest
```

### Deploy com Docker Compose (recomendado para desenvolvimento)

Crie um arquivo `.env` na raiz com as variáveis necessárias:

```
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

### Health check

O container inclui um health check automático (Nginx responde em `http://127.0.0.1/`).

## 4. Deploy via GitHub Actions (CI/CD)

O workflow `.github/workflows/ci.yml` inclui quatro jobs:

| Job | Propósito |
|-----|-----------|
| `quality` | typecheck, lint, testes unitários (32/32), validação de migrations e build de produção |
| `e2e-public` | Testes Playwright das rotas públicas (6/6) |
| `e2e-authenticated` | Testes Playwright do fluxo completo autenticado (registro → onboarding → produto → reserva → pagamento → CRM → indicação → aprovação IA) |
| `deploy` | Build e push da imagem Docker para `ghcr.io` (apenas push para `main`) |

### Configurar no GitHub

1. Vá em **Settings → Secrets and variables → Actions**
2. Adicione os **Repository secrets** listados acima
3. O deploy roda automaticamente em push para `main` (após quality, e2e-public e e2e-authenticated passarem)

### Imagem publicada

```
ghcr.io/<seu-usuario>/eventos-hub:latest
```

### Executar E2E localmente

```bash
# E2E públicas (não requer autenticação)
npm run e2e

# E2E autenticadas (requer Supabase configurado)
VITE_SUPABASE_URL=sua-url VITE_SUPABASE_ANON_KEY=sua-chave npx playwright test e2e/authenticated.spec.ts --headed
```

## 5. Banco de Dados (Supabase)

As migrations estão em `supabase/migrations/`:

```
202611240001_core_schema.sql
202611240002_ai_agent_templates.sql
202611240003_add_requires_approval_to_ai_agents.sql
202611240004_seed_and_onboarding.sql
202611240005_referrals.sql
202611240006_tenant_admin_policy.sql
```

### Validar migrations localmente (sem Docker)

```bash
npm run db:validate
```

### Aplicar em Supabase real

```bash
# Requer Docker para o Supabase CLI
supabase start
supabase db push
```

## 6. Edge Functions do Supabase

As funções estão em `supabase/functions/`:

| Função | Propósito |
|--------|-----------|
| `ai-orchestrator` | Orquestração de tarefas de IA, aprovações |
| `send-email` | Envio de email via Resend |
| `whatsapp-send` | Envio WhatsApp Cloud API |
| `whatsapp-webhook` | Webhook inbound WhatsApp |
| `payment-webhook` | Webhook de pagamento (HMAC) |
| `ai-*` (10 funções) | Agentes especializados de IA |

### Configurar segredos das Edge Functions

```bash
supabase secrets set AI_PROVIDER_API_KEY=...
supabase secrets set EMAIL_API_KEY=...
supabase secrets set WHATSAPP_ACCESS_TOKEN=...
# etc.
```

## 7. Variáveis Necessárias por Funcionalidade

| Funcionalidade | Variáveis Frontend | Variáveis Edge Function |
|---------------|-------------------|------------------------|
| Auth / Multi-tenant | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | — |
| IA / Agentes | — | `AI_PROVIDER_API_KEY`, `AI_PROVIDER_MODEL` |
| Email | — | `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS` |
| WhatsApp | — | `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` |
| Pagamentos | — | `PAYMENT_WEBHOOK_SECRET`, `PAYMENT_API_KEY` |

## 8. Checklist Pré-Deploy

- [ ] `.env` criado com valores reais (não commitar)
- [ ] `VITE_SUPABASE_URL` aponta para projeto Supabase de produção
- [ ] `VITE_SUPABASE_ANON_KEY` é a chave pública correta
- [ ] Migrations aplicadas no Supabase de produção
- [ ] Secrets das Edge Functions configurados (Resend, WhatsApp, IA, pagamento)
- [ ] GitHub Secrets configurados para CI/CD
- [ ] `npm run build` passa localmente
- [ ] `npm run test` passa (32/32)
- [ ] `npm run e2e` passa (6/6 rotas públicas)
- [ ] `npx playwright test e2e/authenticated.spec.ts` passa (fluxo autenticado, se Supabase estiver configurado)
- [ ] `npm run db:validate` passa

## 9. Monitoramento

O container Nginx inclui headers de segurança:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: SAMEORIGIN`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(self)`

Assets em `/assets/` são cacheados por 1 ano (imutáveis). O SPA usa `no-cache` para rotas.

## 10. Suporte

Se o build falhar por falta de variáveis, o `src/lib/env.ts` detecta placeholders e `src/lib/supabase.ts` lança um erro claro: *"Supabase não está configurado. Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY."*