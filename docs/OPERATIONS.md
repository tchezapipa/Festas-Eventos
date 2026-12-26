# EVENTOS HUB — Operações, Localização e Segurança

## 1. Localização (mercado inicial: Angola)

- Idioma: Português (PT-PT/PT-AO).
- Moeda principal: Kwanza (AOA). Valores armazenados em cêntimos; apresentação formatada com `Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA' })`.
- Fuso horário: `Africa/Luanda`.
- Pesquisa por província, município e bairro.
- Contactos com indicativo internacional (+244 para Angola).
- Estrutura preparada para internacionalização (outros países e moedas) via `tenant_settings.country_code` e `currency`.

## 2. Observabilidade e monitorização

- Logs de auditoria (`audit_logs`) para operações críticas (quem, o quê, quando, tenant).
- Logs de sistema (`system_logs`).
- Logs de notificações (`notification_logs`, `email_logs`).
- Consumo e custos de IA (`ai_usage`, `ai_costs`).
- Health checks do Supabase e das Edge Functions.
- Alertas de limites de plano e de consumo de IA.

## 3. Backup e restore

- Backups automatizados do Supabase (PostgreSQL).
- Backup de buckets do Supabase Storage (imagens/vídeos de produtos e venues).
- Procedimento de restore documentado e testado em ambiente de homologação.
- Retenção de logs de auditoria conforme legislação aplicável.

## 4. Segurança

- Row Level Security ativada em todas as tabelas tenant-owner.
- Autenticação via Supabase Auth (sessões, refresh token, MFA recomendado).
- RBAC com permissões atómicas.
- Rate limiting nas Edge Functions e APIs expostas.
- Tokens de integração (WhatsApp, Meta, pagamentos, email) armazenados apenas em secrets do Supabase / variáveis de ambiente do servidor.
- Nenhuma credencial privada no frontend.
- Validação de entradas (Zod no frontend; constraints e tipos no PostgreSQL).
- Proteção contra SQL injection via consultas parametrizadas (Supabase client).
- Gestão de sessões e expiração.
- Isolamento rigoroso: nenhum agente de IA acede a dados de outro tenant.

## 5. Integrações externas (requerem credenciais reais do cliente)

| Integração | Configuração | Nota |
|---|---|---|
| WhatsApp Business Cloud API | Token, Phone Number ID, Webhook verify token | Templates aprovados pela Meta; consentimento e opt-out respeitados. |
| Meta Graph API | Token de acesso | Publicação em redes sociais apenas com aprovação humana. |
| Gateways de pagamento | Chaves de API | Pagamentos apenas confirmados após validação real do parceiro. |
| Serviço de email | `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS`, `EMAIL_API_BASE_URL` | Edge Function `send-email` (Resend por omissão). Valida sessão e associação ao tenant; sem credenciais devolve `503` e nunca marca como enviado. |
| Modelos LLM / IA | Chave de API | Utilizada apenas em Edge Functions; isolamento por tenant. |
| Serviços de mapas/geolocalização | Chave de API | Pesquisa por província, município, bairro. |

## 6. Limites por plano de subscrição

- Starter: utilizadores limitados, produtos limitados, reservas limitadas, poucos agentes IA, poucas campanhas.
- Professional: limites elevados, mais agentes IA, mais campanhas.
- Business: quase ilimitado, suporte prioritário.
- Enterprise: ilimitado, SLA, integrações personalizadas.

Os limites são aplicados no painel do tenant e validados no backend.

## 7. Incidentes e resposta

1. Detetar anomalia (logs de auditoria, alertas de RLS, falhas de integração).
2. Isolar tenant afetado, se necessário (suspensão temporária).
3. Investigar causa raiz (querys de auditoria, logs de Edge Functions).
4. Corrigir e aplicar migração/patch.
5. Comunicar a clientes afetados, quando aplicável.
6. Registar lições aprendidas em `system_logs`.

## 8. Instalação e deploy

### 8.1 Desenvolvimento

1. Clonar o repositório.
2. Copiar `.env.example` para `.env` e preencher variáveis públicas (Supabase URL/anon key).
3. Configurar secrets do Supabase (service role, chaves de IA, WhatsApp, pagamento, email).
4. Validar as migrations sem Docker: `npm run db:validate` (Postgres/WASM via PGlite). Depois aplicar em `supabase/migrations` em ordem com `supabase db push` (inclui RBAC/planos/categorias na `202611240004`, indicações na `202611240005` e política de tenant admin na `202611240006`).
5. Instalar dependências: `npm install`.
6. Executar em desenvolvimento: `npm run dev`.
7. Executar testes: `npm test`; typecheck: `npm run typecheck`; lint: `npm run lint`.
8. Build de produção: `npm run build`.

### 8.2 Primeiro acesso

1. Registe a conta (`/registar`). O trigger `handle_new_user` cria o profile; o **primeiro utilizador torna-se Super Admin**.
2. Crie a organização em `/app/nova-organizacao`; o RPC `fn_create_tenant` provisiona tenant, definições, subscrição de teste, associação `tenant_admin` e os 10 agentes de IA.
3. `profiles.active_tenant_id` define o tenant usado pelo RLS; o seletor no shell chama `fn_set_active_tenant`.

### 8.3 Edge Functions

Deploy: `supabase functions deploy` (publica todas as funções; `whatsapp-webhook` e `payment-webhook` ficam sem verificação JWT conforme `supabase/config.toml`).

- Configure os webhooks no fornecedor:
  - WhatsApp: `https://<project>.supabase.co/functions/v1/whatsapp-webhook` (usa `WHATSAPP_WEBHOOK_VERIFY_TOKEN`).
  - Pagamentos: `https://<project>.supabase.co/functions/v1/payment-webhook` (assinatura HMAC-SHA256 com `PAYMENT_WEBHOOK_SECRET` no header `x-signature`).
- Sem credenciais, as funções devolvem `503` e **nunca** confirmam pagamentos ou envios.

### 8.4 Frontend em produção

- **CI:** `.github/workflows/ci.yml` corre typecheck, lint, testes, `db:validate`, build e E2E Playwright (rotas públicas) em cada push/PR para `main`.
- **E2E local:** `npm run e2e` (instalar Chromium uma vez com `npx playwright install chromium`).
- **Docker:** `Dockerfile` (build multi-stage com Node 22 + Nginx) e `nginx.conf` com fallback SPA e cabeçalhos de segurança.

```bash
docker build   --build-arg VITE_SUPABASE_URL=https://<project>.supabase.co   --build-arg VITE_SUPABASE_ANON_KEY=<anon-key>   --build-arg VITE_APP_URL=https://app.exemplo.ao   -t eventos-hub .
docker run -p 8080:80 eventos-hub
```

- **Vercel/Netlify/CDN:** configurar rewrite de todas as rotas para `/index.html` e definir as variáveis `VITE_*` no build.

### 8.5 Backups e monitorização

- Ativar backups automáticos do PostgreSQL e dos buckets de Storage.
- Testar restore em homologação antes de produção.
- Monitorizar erros das Edge Functions e a tabela `system_logs`.
- Rever `audit_logs` para operações sensíveis (webhooks, suspensão de tenants, recompensas pagas).

Detalhes complementares em `README.md`.
