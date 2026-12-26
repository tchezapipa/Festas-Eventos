-- ============================================================================
-- EVENTOS HUB — Migration 0003: Add requires_approval flag to ai_agents
-- Version: 202611240003
-- Description: Add flag to indicate whether an agent requires human approval before executing tasks.
-- ============================================================================

ALTER TABLE ai_agents
ADD COLUMN requires_approval boolean NOT NULL DEFAULT false;