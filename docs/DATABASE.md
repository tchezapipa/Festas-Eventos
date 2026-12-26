# EVENTOS HUB — Modelo de Base de Dados (PostgreSQL / Supabase)

> Normalização, multi-tenant, RLS, triggers e views analíticas. Todas as tabelas pertencentes a um tenant contêm `tenant_id`. As chaves privadas nunca viajam para o frontend.

## 1. Convenções

- Chaves primárias: `uuid`, geradas com `gen_random_uuid()` (extensão `pgcrypto`).
- Timestamps: `created_at` e `updated_at` (`timestamptz`), `updated_at` atualizado por trigger.
- Texto: `citext` para emails e slugs quando adequado.
- Moeda: armazenada em cêntimos (`bigint`) para evitar erros de ponto flutuante; camada de apresentação converte para AOA.
- Angola: província, município, bairro armazenados como texto normalizado; fuso `Africa/Luanda`.

## 2. Domínios e tabelas

### A. Multi-tenant, autenticação e RBAC

| Tabela | Descrição |
|---|---|
| `tenants` | Organização/fornecedor independente. |
| `tenant_domains` | Domínios personalizados por tenant. |
| `tenant_settings` | Definições comerciais (plano, limites, identidade visual). |
| `profiles` | Utilizador global (ligação a `auth.users`). Flag `is_platform_admin`. |
| `tenant_members` | Associação utilizador → tenant com papel e estado (`invited`, `active`, `suspended`). |
| `roles` | Papéis (Super Admin, Administrador do Tenant, Gestor Comercial, Gestor de Marketing, Colaborador). |
| `permissions` | Permissões atómicas (ex: `catalog.manage`, `venues.manage`). |
| `role_permissions` | Junção muitos-para-muitos entre papéis e permissões. |
| `subscription_plans` | Catálogo de planos (Starter, Professional, Business, Enterprise) com limites. |
| `subscriptions` | Subscrição ativa de um tenant a um plano. |

### B. Catálogo de produtos e materiais

| Tabela | Descrição |
|---|---|
| `categories` | Categorias (balões, decoração de casamentos, tendas, som, etc.). Pode ser global (`tenant_id IS NULL`) ou por tenant. |
| `products` | Produto com modelo comercial (`sale` ou `rental`), preços, stock, localização, entrega/levantamento. |
| `product_images` | Fotografias/vídeos do produto (Supabase Storage). |
| `product_variants` | Variações (tamanho, cor, quantidade). |
| `inventory` | Movimentação e saldo de stock. |
| `rental_items` | Itens alugáveis com calendário de disponibilidade. |
| `rental_availability` | Slots de disponibilidade por período para aluguer. |
| `service_providers` | Fornecedores de serviços (decoração, catering, fotografia). |
| `services` | Serviços contratáveis associados a salões ou produtos. |

### C. Salões e eventos

| Tabela | Descrição |
|---|---|
| `venues` | Salão/espaço (capacidade, localização, preços hora/meio-dia/dia). |
| `venue_images` | Galeria do venue. |
| `venue_features` | Características/equipamentos do venue. |
| `venue_availability` | Calendário de disponibilidade e bloqueios de datas. |
| `venue_bookings` | Reservas de venue (estado, período, sinal, caução). |
| `booking_services` | Serviços adicionais vinculados a uma reserva. |
| `event_types` | Tipos de evento (aniversário, casamento, corporativo). |
| `event_packages` | Pacotes personalizados. |
| `contracts` | Contratos de aluguer de venue. |

### D. Comércio

| Tabela | Descrição |
|---|---|
| `carts` | Carrinho de compras por cliente/tenant. |
| `cart_items` | Itens do carrinho. |
| `orders` | Encomenda (venda ou aluguer). |
| `order_items` | Itens da encomenda. |
| `payments` | Pagamentos (parciais, sinal, reembolsos). Nunca simulados como confirmados sem validação externa. |
| `invoices` | Faturas e recibos. |
| `refunds` | Reembolsos. |
| `commissions` | Comissão da plataforma por reserva/venda. |

### E. Clientes e CRM

| Tabela | Descrição |
|---|---|
| `customers` | Clientes finais (perfil de compra/reserva). |
| `leads` | Leads comerciais (origem, estatuto pipeline, pontuação). |
| `lead_sources` | Origens do lead (site, WhatsApp, indicação, IA). |
| `lead_activities` | Histórico de interações. |
| `sales_pipeline` | Registo de mudança de estado do pipeline. |
| `quotations` | Orçamentos gerados. |
| `customer_interactions` | Interações com cliente. |
| `follow_up_tasks` | Tarefas de seguimento comercial. |

### F. Inteligência artificial

| Tabela | Descrição |
|---|---|
| `ai_agents` | Agentes configurados por tenant (código, nome, categoria, ferramentas autorizadas, estado). |
| `ai_agent_configs` | Configuração detalhada e instruções por agente. |
| `ai_tasks` | Tarefas assíncronas (pendente, em execução, aguardando aprovação, concluída, falhada). |
| `ai_task_logs` | Logs de execução de tarefas. |
| `ai_conversations` | Conversas (WhatsApp, chat). |
| `ai_knowledge` | Base de conhecimento por tenant (memória contextual isolada). |
| `ai_approvals` | Aprovações humanas para ações sensíveis. |
| `ai_usage` | Registo de consumo de IA por agente/tenant. |
| `ai_costs` | Custos estimados/reais por agente. |

### G. Marketing e redes sociais

| Tabela | Descrição |
|---|---|
| `marketing_campaigns` | Campanhas por tenant. |
| `social_accounts` | Contas sociais conectadas (Facebook, Instagram, TikTok, YouTube, LinkedIn). |
| `social_posts` | Publicações programadas/publicadas. |
| `content_calendar` | Calendário editorial. |
| `seo_metadata` | Meta títulos/descrições e dados estruturados por página. |
| `marketing_analytics` | Métricas de desempenho. |
| `campaign_performance` | Resultado por campanha. |

### H. Comunicação

| Tabela | Descrição |
|---|---|
| `whatsapp_accounts` | Integração WhatsApp Business por tenant (token, número ID, verificação). |
| `whatsapp_templates` | Templates aprovados pela Meta. |
| `whatsapp_messages` | Mensagens enviadas/recebidas. |
| `notification_logs` | Logs de notificações. |
| `email_logs` | Logs de email. |

### I. Programa de indicações

| Tabela | Descrição |
|---|---|
| `referrals` | Indicações por tenant: código único (`EH-XXXXXXXX`), cliente indicado, recompensa em percentagem e estado do funil (`pending` → `registered` → `qualified` → `converted`/`rewarded`, ou `expired`/`cancelled`). |
| `referral_rewards` | Recompensas geradas pela conversão de uma indicação; estado `pending` → `approved` → `paid` (ou `cancelled`). Pagamento apenas após aprovação humana. |

- `referrals` e `referral_rewards` têm RLS por `tenant_id`; a conversão é feita via `fn_register_referral_conversion` (transacional e idempotente por estado).
- `referrals.referrer_customer_id` liga ao cliente que indicou; `referrer_user_id` ao colaborador responsável.

### J. Segurança e administração

| Tabela | Descrição |
|---|---|
| `audit_logs` | Auditoria de operações (quem, o quê, quando, tenant). |
| `platform_settings` | Configurações globais da plataforma. |
| `tenant_api_integrations` | Integrações externas configuradas por tenant. |
| `system_logs` | Logs de sistema. |

## 3. Constraints e integridade

- `tenant_id` NOT NULL em todas as tabelas tenant-owner (exceto tabelas globais como `subscription_plans`, `categories` globais, `platform_settings`).
- Foreign Keys com `ON DELETE CASCADE` onde apropriado (ex: membro do tenant removido → associações removidas; tenant suspenso → dados preservados, acesso bloqueado por RLS).
- Check constraints para enums de estado (`status`, `commercial_model`, `commercial_model` em `sale`/`rental`, estados de pipeline, estados de tarefa IA).
- Exclusão de sobreposição de reservas de venue: range `tstzrange` com constraint `EXCLUDE USING gist (tenant_id WITH =, venue_id WITH =, periodo WITH &&)` para reservas ativas (impede duplicidade).
- Stock não negativo (`CHECK stock_quantity >= 0`).

## 4. Índices

- Índices B-tree em `tenant_id` em todas as tabelas tenant-owner.
- Índices em colunas de filtro frequente: `products(category_id, is_published)`, `venues(tenant_id, is_published)`, `leads(tenant_id, status)`, `ai_tasks(tenant_id, status, agent_id)`, `venue_bookings(tenant_id, venue_id, periodo)`.
- Índice GIN para busca textual em `products.name`, `products.description`, `venues.name`, `venues.description`.
- Índice único em `tenants.slug` e `tenant_domains.domain`.

## 5. Triggers

- `set_updated_at()` — atualiza `updated_at` em todas as tabelas relevantes.
- `audit_trigger()` — registra INSERT/UPDATE/DELETE em `audit_logs` com usuário e tenant.
- `validate_booking_no_overlap()` — função usada pela exclusão de gama para impedir reservas duplicadas de venue.
- `reserve_stock()` / `release_stock()` — funções transacionais para reserva e liberação de stock de aluguer/venda.

## 6. Row Level Security (RLS)

Todas as tabelas tenant-owner têm RLS ativada. Exemplo de política:

```sql
ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_products ON products
FOR ALL
USING (tenant_id = current_tenant_id());

CREATE POLICY public_read_published_products ON products
FOR SELECT
USING (is_published = true);
```

- `current_tenant_id()` lê `profiles.active_tenant_id` do utilizador e valida que continua a ser membro ativo; se não estiver definido, usa a associação ativa mais recente.
- `fn_set_active_tenant(p_tenant_id)` valida a associação e grava o tenant ativo. É chamado pelo seletor de organização no frontend.
- `is_tenant_member(p_tenant_id)` permite listar todas as organizações do utilizador (multi-organização), não apenas a ativa.
- Super Admin (`profiles.is_platform_admin`) tem política separada de acesso total.
- Políticas de escrita exigem papel/permissão do membro do tenant (verificado via `tenant_members` → `role_permissions`).
- Agentes de IA executam apenas ferramentas autorizadas e respeitam o `tenant_id` do utilizador responsável.

## 7. Views analíticas

- `vw_tenant_dashboard` — métricas por tenant (produtos, venues, leads, tarefas IA ativas).
- `vw_tenant_revenue` — faturação por tenant/mês.
- `vw_ai_agent_metrics` — consumo de IA, tarefas concluídas/falhadas por agente.
- `vw_marketing_performance` — campanhas e publicações por tenant.
- `vw_referral_performance` — total/convertidas/pendentes e recompensas pagas/pendentes por tenant.

## 8. Dados de referência (seed estrutural apenas)

As migrations `202611240004`/`202611240005` semeiam (idempotente):
- Papéis: `platform_admin`, `tenant_admin`, `commercial_manager`, `marketing_manager`, `collaborator`.
- Permissões base (`catalog.manage`, `venues.manage`, `bookings.manage`, `orders.manage`, `payments.manage`, `crm.manage`, `customers.manage`, `marketing.manage`, `ai.manage`, `billing.manage`, `team.manage`, `reports.view`) e respetivo mapeamento em `role_permissions`.
- Planos de subscrição (Starter, Professional, Business, Enterprise) com limiares e preços em cêntimos de AOA.
- Tipos de evento e categorias globais (`tenant_id IS NULL`).

Também cria o trigger `handle_new_user` (profile automático no registo; o primeiro utilizador torna-se Super Admin) e a função `fn_create_tenant` self-service que provisiona tenant, definições, subscrição de teste, associação `tenant_admin` e os 10 agentes de IA.

Não são semeados tenants, produtos, leads, encomendas ou dados de negócio fictícios.
