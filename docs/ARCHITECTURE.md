# EVENTOS HUB — Arquitetura Técnica

> **Produto:** Plataforma SaaS multi-tenant de festas, eventos, aluguer de salões e venda de materiais para festas.  
> **Mercado inicial:** Angola (Português, Kwanza — AOA, fuso `Africa/Luanda`).  
> **Estado:** Fase 1 (fundação) implementada. Apenas integrações com credenciais reais do cliente são ativadas; nada é simulado como confirmado.

## 1. Stack tecnológica

| Camada | Tecnologia | Observação |
|---|---|---|
| Frontend | React 19 + TypeScript + Vite | SPA, bundling rápido, HMR |
| Estilos | Tailwind CSS | Design system premium, tema claro/escuro |
| Consultas de servidor | TanStack Query (v5) | Cache, revalidação, estados de carga/erro |
| Roteamento | React Router DOM | Rotas públicas e protegidas por tenant |
| Formulários | React Hook Form + Zod | Validação no frontend, mensagens em PT |
| Backend / BaaS | Supabase (PostgreSQL, Auth, Storage, Realtime, Edge Functions) | Todas as regras de isolamento vivem na base de dados |
| Inteligência artificial | Modelos LLM via API (configurável por Edge Function) | Chaves privadas apenas no servidor/Supabase secrets |
| Integrações | WhatsApp Business Cloud API, Meta Graph API, gateways de pagamento, email | Adaptadores reais; requerem credenciais do cliente |
| Testes | Vitest + Testing Library | Unitários e de integração do frontend |
| Lint | oxlint | Regras React/TypeScript |

Todas as credenciais privadas vivem em variáveis de ambiente do servidor / secrets do Supabase. Nunca no frontend.

## 2. Modelo multi-tenant

Cada empresa/fornecedor é um **tenant** com isolamento rígido:

- `tenants` — identidade, estado, cor primária, moeda, fuso, contacto, WhatsApp.
- `tenant_domains` — domínios personalizados por tenant.
- `tenant_settings` — definições comerciais por tenant (plano, limites, identidade visual).
- `profiles` — utilizador global (Supabase Auth), com flag `is_platform_admin`.
- `tenant_members` — associação utilizador → tenant com papel e estado.
- `roles` / `permissions` / `role_permissions` — RBAC atómico.
- `subscriptions` / `subscription_plans` — planos Starter, Professional, Business, Enterprise.

**Regra de ouro:** toda tabela pertencente a um tenant tem `tenant_id`. O acesso é filtrado por RLS com base no contexto do utilizador autenticado e na sua associação ativa ao tenant. Nenhum agente de IA acede a dados de outro tenant.

## 3. Segurança e isolamento

- **Row Level Security (RLS)** ativada em todas as tabelas tenant-owner.
- Função auxiliar `current_tenant_id()` lê o `tenant_id` da associação ativa do `auth.uid()`.
- Políticas de leitura pública apenas onde explicitamente necessário (produtos publicados, venues publicados, páginas públicas do tenant).
- Políticas de escrita exigem papel/permissão do membro do tenant.
- Super Admin acede através de perfil com `is_platform_admin = true` e políticas separadas.
- Triggers `updated_at` automáticos.
- Constraints, FKs, índices e exclusões de sobreposição para reservas (impedem reservas duplicadas de venue e stock).

## 4. Módulos e fluxos de negócio

### Marketplace público
- Catálogo de produtos (venda definitiva / aluguer temporário) com categorias, SKU, preço, stock, localização, entrega/levantamento.
- Venues (salões) com capacidade, preços por hora / meio-dia / dia, pacotes, disponibilidade.
- Páginas públicas otimizadas para SEO por tenant.
- Motor de pesquisa com filtros (nome, tipo de evento, localização, preço, capacidade, disponibilidade, categoria).

### Reservas e pedidos
- Reservas de venue por horas, meio-dia, dia completo e pacotes personalizados.
- Bloqueio de datas e calendário visual para impedir duplicidade.
- Encomendas de produtos com carrinho, pagamento parcial, sinal, faturas, reembolsos, cancelamentos.
- Comissões da plataforma por reserva e venda.

### CRM
- Leads com origem, estatuto (novo → contactado → qualificado → em negociação → proposta enviada → fechado → perdido), responsável, próxima ação, pontuação.

### WhatsApp
- Botão de contacto em cada anúncio, envio de informações, orçamentos, notificações de reservas, lembretes de pagamento.
- Templates aprovados, gestão de consentimento, encaminhamento para atendimento humano. Cada tenant configura a sua própria integração Meta.

### Inteligência artificial (10 agentes)
Orquestrador central + 10 agentes especializados (ver `docs/AGENTS.md`):
1. AI Orchestrator
2. AI Market Research
3. AI Lead Generation
4. AI Sales Agent
5. AI WhatsApp Assistant
6. AI Social Media Manager
7. AI Content Creator
8. AI SEO Specialist
9. AI Customer Success
10. AI Business Analyst

Tarefas assíncronas com estados: pendente → em execução → aguardando aprovação → concluída / falhada. Aprovação humana obrigatória para publicação e envio comercial.

### Administração global (Super Admin)
- Gestão de tenants, utilizadores, subscrições, planos, pagamentos, comissões, categorias, anúncios, denúncias, integrações, agentes globais, custos de IA, relatórios financeiros, auditoria.

## 5. Estrutura de pastas

```
eventos-hub/
├── supabase/
│   ├── config.toml
│   ├── .env.example
│   └── migrations/
│       ├── 202611240001_core_schema.sql
│       ├── 202611240002_ai_agents.sql
│       ├── 202611240003_marketplace_commerce.sql
│       ├── 202611240004_crm_leads.sql
│       ├── 202611240005_marketing_social.sql
│       ├── 202611240006_whatsapp_comms.sql
│       ├── 202611240007_admin_audit.sql
│       └── 202611240008_rls_and_functions.sql
├── src/
│   ├── app/                 # Providers, roteador, shell da aplicação
│   ├── assets/              # Imagens estáticas (herói, ícones)
│   ├── components/
│   │   ├── auth/            # ProtectedRoute
│   │   ├── layout/          # AppShell, PublicLayout
│   │   ├── marketplace/     # LeadRequestCard
│   │   ├── shared/          # ConfigurationRequired
│   │   └── ui/              # Button, Card, Input, Modal, DataTable, etc.
│   ├── contexts/            # AuthContext, TenantContext
│   ├── features/
│   │   ├── ai/              # AgentsPage
│   │   ├── auth/            # LoginPage, RegisterPage
│   │   ├── catalog/         # ProductsPage
│   │   ├── crm/             # LeadsPage
│   │   ├── dashboard/       # TenantDashboard
│   │   ├── marketing/       # HomePage
│   │   ├── marketplace/     # MarketplacePage, ProductDetailsPage, VenuesPage, VenueDetailsPage
│   │   └── venues/          # VenuesPage (gestão de tenant)
│   ├── lib/                 # cn, env, errors, format, supabase
│   ├── types/database.ts    # Tipos TypeScript do esquema Supabase
│   ├── main.tsx
│   └── index.css            # Tailwind + design tokens
├── docs/
│   ├── ARCHITECTURE.md
│   ├── DATABASE.md
│   ├── AGENTS.md
│   ├── IMPLEMENTATION_PLAN.md
│   └── OPERATIONS.md
├── .env.example
├── package.json
├── tsconfig.*.json
└── vite.config.ts
```

## 6. Diagramas (Mermaid)

### Arquitetura de alto nível
```mermaid
flowchart TD
    subgraph Cliente [Navegador do cliente/colaborador]
        UI[React + Vite + Tailwind]
        RQ[TanStack Query]
    end

    subgraph Supabase [Supabase Platform]
        Auth[Supabase Auth]
        DB[(PostgreSQL + RLS)]
        STG[Supabase Storage]
        RT[Supabase Realtime]
        EF[Edge Functions]
    end

    subgraph Externo [Serviços externos (credenciais do cliente)]
        WA[WhatsApp Business Cloud API]
        MG[Meta Graph API]
        LLM[Modelo LLM / IA]
        PAY[Gateway de pagamento]
        EM[Serviço de email]
    end

    UI --> RQ
    RQ --> Auth
    RQ --> DB
    UI --> STG
    UI --> RT
    EF --> DB
    EF --> WA
    EF --> MG
    EF --> LLM
    EF --> PAY
    EF --> EM
```

### Isolamento multi-tenant
```mermaid
flowchart TB
    Auth[Utilizador autenticado Supabase Auth] --> Member[tenant_members: user_id + tenant_id + role_id]
    Member --> Ctx[Contexto de tenant atual (localStorage + sessão)]
    Ctx --> RLS[Row Level Security: tenant_id = current_tenant_id()]
    RLS --> DB[(PostgreSQL)]
    subgraph Tenant A [Tenant A — Empresa de festas]
        TA[Produtos, venues, reservas, leads, agentes IA]
    end
    subgraph Tenant B [Tenant B — Outro fornecedor]
        TB[Produtos, venues, reservas, leads, agentes IA]
    end
    DB --> TA
    DB --> TB
```

## 7. Princípios obrigatórios de desenvolvimento

1. Não criar apenas interfaces estáticas; cada botão tem ação real ou erro explicativo.
2. Não utilizar dados fictícios como se fossem reais.
3. Não simular pagamentos como confirmados sem validação do fornecedor/parceiro.
4. Agentes não publicam nem enviam mensagens comerciais sem aprovação humana.
5. Isolamento multi-tenant aplicado na base de dados, não apenas no frontend.
6. Migrations SQL reproduzíveis e versionadas.
7. Variáveis de ambiente para todas as credenciais; nada exposto no frontend.
8. Testes automatizados em cada fase.
