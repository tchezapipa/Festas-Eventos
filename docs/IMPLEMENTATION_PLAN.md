# EVENTOS HUB — Plano de Implementação (7 fases)

> Desenvolvimento faseado. Não se avança para módulos dependentes sem validar os módulos fundamentais. Cada fase termina com testes, critérios de aceitação e registo do que foi implementado.

## FASE 1 — FUNDAÇÃO (em execução)

**Objetivo:** Base do projeto, autenticação real, multi-tenant, RBAC, esquema de base de dados e RLS.

**Tarefas:**
1. Configurar projeto React + TypeScript + Vite + Tailwind. ✅ (feito)
2. Criar arquitetura de pastas e tipos de base de dados. ✅ (feito)
3. Configurar Supabase (Auth, PostgreSQL, Storage, Realtime, Edge Functions).
4. Criar autenticação (login, registo, recuperação de sessão). ✅ (feito)
5. Criar multi-tenant (tenants, membros, domínios, definições). ✅ (feito)
6. Implementar RBAC (papéis, permissões, role_permissions). ✅ (feito)
7. Criar migrations SQL organizadas e versionadas. ⏳ (em curso)
8. Implementar RLS e funções de isolamento. ⏳ (em curso)

**Critérios de aceitação:**
- `npm run typecheck` passa sem erros.
- Migration aplica-se em Supabase local sem erros.
- Utilizador consegue entrar, ver os seus tenants e mudar de tenant.
- RLS impede leitura/escrita de dados de outro tenant (teste de isolamento).
- Super Admin distingue-se de membros de tenant.

**Ficheiros criados/modificados:** `src/`, `docs/ARCHITECTURE.md`, `docs/DATABASE.md`, `docs/AGENTS.md`, `.env.example`, `supabase/migrations/202611240001_core_schema.sql`.

**Próxima fase:** FASE 2 — MARKETPLACE.

---

## FASE 2 — MARKETPLACE

**Objetivo:** Catálogo público, produtos, salões, pesquisa e disponibilidade.

**Tarefas:**
1. Cadastro completo de produtos (venda e aluguer) com variações, stock, localização, entrega/levantamento.
2. Gestão de salões/venues com capacidade, preços, pacotes, fotos, localização geográfica.
3. Categorias de produtos e serviços.
4. Motor de pesquisa pública com filtros avançados, ordenação e geolocalização.
5. Páginas públicas por tenant (SEO: meta títulos, descrições, dados estruturados).
6. Calendário de disponibilidade de venues e itens alugáveis.
7. CRUD completo no painel do tenant para produtos e venues.

**Critérios de aceitação:**
- Fornecedor cria/edita/elimina produto e venue apenas no seu tenant.
- Cliente vê apenas produtos/venues publicados.
- Pesquisa retorna resultados coerentes com filtros aplicados.
- Não há simulação de pagamento ou stock neste módulo.

**Próxima fase:** FASE 3 — COMERCIAL.

---

## FASE 3 — COMERCIAL

**Objetivo:** Reservas, encomendas, orçamentos, CRM, WhatsApp e pagamentos.

**Tarefas:**
1. Reservas de venue por horas, meio-dia, dia completo e pacotes personalizados.
2. Bloqueio de datas e calendário visual sem reservas duplicadas (exclusão de gama no PostgreSQL).
3. Encomendas de produtos, carrinho, pagamento parcial, sinal, faturas, recibos.
4. Orçamentos e solicitações de orçamento.
5. CRM integrado: leads, pipeline (novo → contactado → qualificado → em negociação → proposta enviada → fechado → perdido), tarefas de seguimento.
6. Integração WhatsApp Business Platform oficial (botão de contacto, templates, consentimento, notificações de reservas, lembretes de pagamento).
7. Pagamentos: integração real com parceiros disponíveis em Angola (transferência bancária, referências, serviços digitais). Nunca simular pagamento como confirmado sem validação do fornecedor.
8. Comissões da plataforma por reserva e venda.

**Critérios de aceitação:**
- Reserva duplicada de venue no mesmo período é rejeitada pela base de dados.
- Pagamento apenas marca `confirmed` após webhook/validação do parceiro.
- CRM regista interações reais e próxima ação.
- WhatsApp envia apenas com template aprovado e consentimento.

**Próxima fase:** FASE 4 — INTELIGÊNCIA ARTIFICIAL.

---

## FASE 4 — INTELIGÊNCIA ARTIFICIAL

**Objetivo:** Orquestrador e 10 agentes, tarefas assíncronas, dashboard de IA, aprovações humanas.

**Tarefas:**
1. Criar orquestrador central de IA.
2. Criar os 10 agentes especializados com ferramentas autorizadas.
3. Implementar sistema de tarefas assíncronas (pendente, em execução, aguardando aprovação, concluída, falhada).
4. Criar dashboard de controle dos agentes (métricas, ativa/pausa, objetivos, limites).
5. Implementar aprovações humanas para ações sensíveis.
6. Implementar métricas de consumo e custos de IA por agente.
7. Memória contextual por tenant (`ai_knowledge`).

**Critérios de aceitação:**
- Agente não executa ferramenta não autorizada.
- Ação sensível não é executada sem aprovação humana registada.
- Isolamento de dados por tenant respeitado por todos os agentes.
- Dashboard reflete estados reais de tarefas.

**Próxima fase:** FASE 5 — MARKETING.

---

## FASE 5 — MARKETING

**Objetivo:** Gestão de redes sociais, calendário editorial, conteúdos, SEO, prospecção, campanhas, análises.

**Tarefas:**
1. Gestão de redes sociais (Facebook, Instagram, TikTok, YouTube, LinkedIn) via integrações oficiais.
2. Calendário editorial e programação de publicações (apenas após aprovação humana).
3. Criação de conteúdos comerciais (anúncios, descrições, campanhas sazonais).
4. SEO local, de produtos e de salões (meta títulos, descrições, dados estruturados).
5. Prospecção automática respeitando legislação e consentimento.
6. Campanhas de marketing e medição de desempenho.
7. Análises de marketing.

**Critérios de aceitação:**
- Publicação não ocorre sem aprovação humana.
- SEO metadata preenchida para páginas públicas.
- Campanhas registam desempenho real, não fictício.

**Próxima fase:** FASE 6 — SAAS E MONETIZAÇÃO.

---

## FASE 6 — SAAS E MONETIZAÇÃO

**Objetivo:** Planos, subscrições, comissões, gestão financeira, painel Super Admin.

**Tarefas:**
1. Planos de subscrição (Starter, Professional, Business, Enterprise) com limites configuráveis.
2. Gestão de subscrições e pagamentos de tenants.
3. Comissões da plataforma por reserva e venda.
4. Gestão financeira (faturas, recibos, reembolsos, histórico).
5. Painel Super Admin: dashboard global, gestão de tenants, utilizadores, planos, pagamentos, comissões, categorias, anúncios, denúncias, integrações, agentes globais, custos de IA, relatórios financeiros, auditoria.
6. Métricas de negócio: MRR, ARR, CAC, LTV, Churn, taxa de conversão, receita por tenant/categoria.

**Critérios de aceitação:**
- Super Admin consegue criar, suspender e eliminar tenants.
- Limites de plano são aplicados (utilizadores, produtos, reservas, agentes IA, campanhas).
- Comissões calculadas corretamente.
- Auditoria regista operações críticas.

**Próxima fase:** FASE 7 — TESTES E PRODUÇÃO.

---

## FASE 7 — TESTES E PRODUÇÃO

**Objetivo:** Qualidade, segurança, otimização e deploy.

**Tarefas:**
1. Testes unitários (Vitest + Testing Library).
2. Testes de integração (fluxos de reserva, compra, lead, IA).
3. Testes de segurança (RLS, isolamento multi-tenant, autenticação).
4. Testes de reservas simultâneas (concorrência).
5. Testes de pagamentos (validação real, não simulação).
6. Testes de agentes de IA (tarefas, aprovações, isolamento).
7. Otimização de desempenho e build de produção.
8. Deploy e instruções de instalação.

**Critérios de aceitação:**
- Cobertura de testes mínima nos módulos críticos.
- Nenhuma fuga de dados entre tenants.
- Build de produção passa sem erros.
- Documentação de instalação e deploy publicada (`docs/OPERATIONS.md`, `README.md`).

**Entregáveis finais:** documentação completa, migrations, políticas RLS, autenticação, multi-tenant, frontend, backend, painéis Super Admin e Tenant, marketplace público, reservas, vendas, CRM, WhatsApp, orquestrador + 10 agentes, dashboard de marketing, subscrições, testes, instruções de deploy.
