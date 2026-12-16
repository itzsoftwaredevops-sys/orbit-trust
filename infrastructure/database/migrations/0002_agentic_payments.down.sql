-- =============================================================================
-- ORBIT TRUST — Rollback 0002: Drop Phase 6 Agentic Payment Tables
-- =============================================================================

DROP TABLE IF EXISTS payment_reconciliation_events CASCADE;
DROP TABLE IF EXISTS payment_receipts CASCADE;
DROP TABLE IF EXISTS payment_intents CASCADE;
