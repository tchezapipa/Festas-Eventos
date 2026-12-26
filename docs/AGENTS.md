# EVENTOS HUB — Arquitetura da Inteligência Artificial (10 agentes)

> O sistema funciona como uma equipa digital de marketing, vendas, atendimento e prospecção, coordenada por um Orquestrador Central de IA. Toda execução respeita isolamento por tenant, ferramentas autorizadas e aprovação humana para ações sensíveis.

## 1. Orquestrador Central (Agente 1 — AI ORCHESTRATOR)

Responsável por coordenar todos os outros agentes.

**Funções:**
- Distribuir e delegar tarefas entre agentes especializados.
- Monitorizar resultados e gerir prioridades.
- Evitar tarefas duplicadas (idempotência por chave de tarefa).
- Controlar permissões: cada agente acede apenas a dados do tenant do utilizador responsável.
- Produzir relatórios executivos.
- Solicitar aprovação humana para ações sensíveis (publicação em redes sociais, envio de mensagens comerciais WhatsApp/email, alteração de preços, reservas confirmadas).

**Entrada:** tarefa com objetivo, agente alvo, prioridade e contexto do tenant.  
**Saída:** tarefa criada, delegada ou encaminhada para aprovação humana.

**Contrato HTTP da Edge Function `ai-orchestrator`:**
- `POST` (sem `action` ou `action: "create"`) com `{ tenant_id, agent_code, objective, priority?, requested_by? }` — cria/delega a tarefa.
- `POST` com `{ action: "approve_task", task_id, reviewed_by }` (ou `POST /approve_task/:task_id`) — aprova após revisão humana.
- `GET /task/:task_id` — devolve tarefa e aprovação pendente.
Nenhuma ação sensível é executada sem aprovação registada em `ai_approvals`.

## 2. Agentes especializados (2–10)

| # | Agente | Responsabilidade principal | Ferramentas autorizadas (exemplo) |
|---|---|---|---|
| 2 | AI Market Research | Tendências de festas, concorrentes, oportunidades, produtos populares, novas categorias. | Leitura pública de catálogo/venues, pesquisa de palavras-chave (SEO), relatórios de tráfego. |
| 3 | AI Lead Generation | Prospecção de potenciais clientes a partir de fontes públicas e autorizadas, classificação de leads, registo no CRM. | Criação de leads, score de interesse, listas de prospecção. Sem recolha indiscriminada; sem mensagens não solicitadas. |
| 4 | AI Sales Agent | Responder perguntas comerciais, recomendar salões/materiais, orçamentos, comparação, recuperação de carrinhos (quando permitido), encaminhamento para vendedor humano. | Consulta de produtos/venues, geração de orçamentos, registo de interações. |
| 5 | AI WhatsApp Assistant | Atendimento 24h, intenção do cliente, consulta de produtos/disponibilidade, propostas, recolha de dados de reserva, encaminhamento de casos complexos. | Leitura de catálogo/venues, criação de leads/orçamentos, envio de mensagens apenas com template aprovado e consentimento. |
| 6 | AI Social Media Manager | Calendário editorial, ideias de publicação, legendas, hashtags, roteiros de vídeo, tendências, relatórios de desempenho, agendamento via APIs oficiais. | Criação de posts em `content_calendar` com estado `aguardando_aprovação`; publicação apenas após aprovação humana. |
| 7 | AI Content Creator | Anúncios de salões, descrições de produtos, textos promocionais, campanhas sazonais, CTAs, sugestão de imagem/vídeo. | Geração de texto para `products.description`, `venues.description`, campanhas. |
| 8 | AI SEO Specialist | Pesquisa de palavras-chave, otimização de páginas, SEO local/produto/venue, meta títulos/descrições, dados estruturados, recomendações de posicionamento. | Leitura/escrita de `seo_metadata`; auditoria de páginas públicas. |
| 9 | AI Customer Success | Acompanhamento pós-compra, lembretes autorizados, solicitação de avaliações, identificação de clientes recorrentes/inativos, ofertas personalizadas. | Leitura de encomendas/reservas, criação de campanhas de fidelização, envio apenas com consentimento. |
| 10 | AI Business Analyst | Análise de vendas, reservas, faturação, conversões, campanhas, previsão de procura, relatórios executivos. | Leitura analítica (views) de vendas/reservas/campanhas; produção de relatórios. |

## 3. Ciclo de vida das tarefas (IA)

```
pendente → em execução → aguardando aprovação → concluída
                                    ↘ falhada
```

- `pendente`: tarefa criada e na fila do orquestrador.
- `em execução`: agente a processar a tarefa.
- `aguardando aprovação`: ação sensível pendente de revisão humana (publicação, envio comercial, alteração de preço).
- `concluída`: tarefa executada com sucesso.
- `falhada`: erro registado em `ai_task_logs`; notificação ao administrador do tenant.

Cada tarefa regista: `tenant_id`, `agent_id`, `status`, `prioridade`, `input`, `output`, `error_message`, timestamps.

## 4. Memória contextual e isolamento

- Base de conhecimento (`ai_knowledge`) por tenant: documentos, FAQs, catálogo, histórico de conversas.
- O agente nunca acede a `tenant_id` diferente do do utilizador que iniciou a tarefa.
- Contexto de conversa (`ai_conversations`) isolado por tenant e por contacto.

## 5. Aprovação humana (`ai_approvals`)

Ações sensíveis exigem aprovação antes de execução:

- Publicação em redes sociais (Facebook, Instagram, TikTok, YouTube, LinkedIn).
- Envio de mensagens comerciais via WhatsApp (templates não de sessão).
- Alteração de preços públicos ou condições de aluguer.
- Confirmação de reservas com pagamento.

Fluxo: agente gera proposta → registo em `ai_approvals` (estado `pending`) → administrador do tenant aprova/rejeita → execução ou rejeição registada em log.

## 6. Consumo e custos

- `ai_usage`: tokens/chamadas por agente, tenant e período.
- `ai_costs`: custo estimado por agente; limites mensais configuráveis (`monthly_usage_limit`).
- Dashboard de IA apresenta consumo e custos por agente; alertas quando próximo do limite do plano.

## 7. Salvaguardas legais e de consentimento

- Lead Generation respeita legislação de privacidade e políticas das plataformas; não recolha indiscriminada, não envio de mensagens não solicitadas.
- WhatsApp: gestão de consentimento, templates aprovados pela Meta, opt-out respeitado.
- Redes sociais: programação via integrações oficiais apenas com aprovação humana.
- Nenhum dado de um tenant é exposto a outro tenant ou a modelos de IA de forma não isolada.

## 8. Dashboard de controle dos agentes

Métricas apresentadas:
- Agentes ativos / pausados.
- Tarefas em execução, concluídas, com erro.
- Leads encontrados e qualificados.
- Campanhas criadas, publicações programadas.
- Conversas iniciadas, oportunidades geradas, conversões atribuídas.
- Consumo de IA e custos por agente.

Ações permitidas: ativar/desativar agentes, definir objetivos, configurar instruções, horários, limites de utilização, ferramentas autorizadas, aprovar ações, consultar histórico, avaliar desempenho.
