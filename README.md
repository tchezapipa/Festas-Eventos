# EVENTOS HUB

Plataforma SaaS multi-tenant para festas, eventos, aluguer de salões e venda de materiais para festas, com equipa de 10 agentes de IA coordenada por um orquestrador central.

- **Mercado inicial:** Angola (Português, Kwanza — AOA, `Africa/Luanda`).
- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS, TanStack Query, React Hook Form + Zod.
- **Backend:** Supabase (PostgreSQL + RLS, Auth, Storage, Realtime, Edge Functions).
- **Testes:** Vitest + Testing Library. **Lint:** oxlint.

## Estado

As fases 1–6 estão implementadas no código (fundação, marketplace, comercial, IA, marketing e SaaS). O build, typecheck, lint (sem erros) e testes passam. Os próximos passos estão em `docs/IMPLEMENTATION_PLAN.md` e no final deste ficheiro.

## Arranque rápido

```bash
npm install
cp .env.example .env       # preencher VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY
npm run dev
```

Sem Supabase configurado a aplicação mostra um aviso de configuração em vez de falhar silenciosamente.

## Base de dados e Edge Functions

> Validação sem Docker: `npm run db:validate` aplica todas as migrations num Postgres real (PGlite/WASM) e verifica bootstrap, onboarding, 10 agentes, indicações e bloqueio de reservas sobrepostas.


Aplicar as migrations por ordem em `supabase/migrations`:

| Versão | Conteúdo |
|---|---|
| `202611240001` | Esquema core: multi-tenant, RBAC, catálogo, comércio, CRM, IA, marketing, WhatsApp, auditoria, RLS |
| `202611240002` | Templates globais dos 10 agentes de IA + provisionamento por tenant |
| `202611240003` | Flag `requires_approval` nos agentes |
| `202611240004` | Seed de roles/permissões/planos/categorias, `handle_new_user`, `active_tenant_id`, onboarding self-service (`fn_create_tenant`), `fn_set_active_tenant` |
| `202611240005` | Programa de indicações: `referrals`, `referral_rewards`, RLS, permissão `referrals.manage`, RPC `fn_register_referral_conversion` e view `vw_referral_performance` |

```bash
supabase db push          # ou supabase migration up em ambiente local
supabase functions deploy   # publica todas as Edge Functions com a config de verify_jwt do config.toml
```

### Edge Functions

- `ai-orchestrator` — cria tarefas (`action: create`), aplica aprovação humana (`action: approve_task` ou `POST /approve_task/:id`), regista uso/custos e expõe `GET /task/:id`. O frontend (`src/services/aiService.ts`) chama esta função; não cria tarefas diretamente.
- `ai-*` (9 agentes) — executam com ferramentas autorizadas e isolamento por tenant.
- `send-email` — valida sessão + associação ao tenant, envia via Resend (`EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS`) e registra em `email_logs`. Sem credenciais devolve `503`; nunca marca como enviado sem entrega.
- `whatsapp-send` — envia texto/template via WhatsApp Cloud API oficial, valida sessão + tenant e registra em `whatsapp_messages`. Sem conta configurada devolve `503`.
- `whatsapp-webhook` — verificação `hub.challenge` com `WHATSAPP_WEBHOOK_VERIFY_TOKEN` e ingestão de mensagens recebidas em `whatsapp_messages`.
- `payment-webhook` — valida assinatura HMAC-SHA256 com `PAYMENT_WEBHOOK_SECRET`; só confirma pagamentos após validação, recalcula `orders.paid_cents`/estado e registra em `audit_logs`. Eventos duplicados são idempotentes.

Secrets necessários no servidor: `SUPABASE_SERVICE_ROLE_KEY`, `AI_PROVIDER_API_KEY`, `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS`, `WHATSAPP_*`, `PAYMENT_*`. Nenhuma credencial privada vive no frontend.

`supabase/config.toml` já marca `whatsapp-webhook` e `payment-webhook` com `verify_jwt = false` (fornecedores externos) e mantém JWT obrigatório nas restantes funções. O CI corre `npm run db:validate`, que aplica as migrations num Postgres real (PGlite/WASM) sem Docker.

## Scripts

```bash
npm run dev        # servidor de desenvolvimento
npm run typecheck  # TypeScript (strict)
npm run lint       # oxlint
npm run test       # Vitest
npm run build      # build de produção
npm run preview    # servir o build
npm run db:validate # aplica migrations 0001–0006 num Postgres/WASM e valida o fluxo
npm run e2e          # Playwright: rotas públicas e guardas (Chromium)
npm run db:start    # Supabase local (requer Docker)
npm run db:reset    # aplica migrations no Supabase local
npm run functions:serve # Edge Functions locais
```

## Primeiro acesso

1. Registe a conta (`/registar`). O trigger `handle_new_user` cria o profile; o **primeiro utilizador da plataforma torna-se Super Admin**.
2. Crie a organização em `/app/nova-organizacao` (plano, nome e slug). O RPC `fn_create_tenant` cria o tenant, as definições, a subscrição de teste, a associação como `tenant_admin` e os 10 agentes de IA.
3. `profiles.active_tenant_id` define o tenant ativo usado pelo RLS; o seletor de organização no shell chama `fn_set_active_tenant`.

## Documentação

- `docs/ARCHITECTURE.md` — stack, modelo multi-tenant, segurança e fluxos.
- `docs/DATABASE.md` — esquema, constraints, triggers, RLS e views.
- `docs/AGENTS.md` — orquestrador, 10 agentes, ciclo de tarefas e aprovações.
- `docs/IMPLEMENTATION_PLAN.md` — plano por fases e critérios de aceitação.
- `docs/OPERATIONS.md` — localização, observabilidade, backups, segurança e deploy.

## Próximos passos

1. **Integrações reais** — configurar credenciais de WhatsApp/Meta/pagamento/email do cliente nos secrets do Supabase. Os adaptadores já existem e devolvem `503` sem credenciais; nada é simulado.
2. **Testes E2E** — fluxos completos de registo → onboarding → produto → reserva → pagamento → CRM → conversão de indicação → aprovação de IA, com Supabase local.
3. **Deploy** — pipeline CI em `.github/workflows/ci.yml`, `Dockerfile` + `nginx.conf` prontos; falta configurar secrets de produção e backups/monitorização.

O programa de indicações, o onboarding, o painel Super Admin, os webhooks de WhatsApp e pagamentos e o deploy base estão implementados neste repositório.
