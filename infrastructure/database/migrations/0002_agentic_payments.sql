-- =============================================================================
-- ORBIT TRUST — Migration 0002: Phase 6 Agentic Payments, x402 V2 & Receipts
-- Exact integer stroop accounting; Stellar Testnet remains authoritative.
-- =============================================================================

CREATE TABLE IF NOT EXISTS payment_intents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id TEXT NOT NULL UNIQUE,
  protocol TEXT NOT NULL CHECK (protocol IN ('x402', 'mpp')),
  protocol_version INTEGER NOT NULL DEFAULT 2,
  scheme TEXT NOT NULL,
  network TEXT NOT NULL CHECK (network IN ('stellar:testnet')),
  payer_agent_id TEXT,
  provider_agent_id TEXT,
  payer_address VARCHAR(56) NOT NULL,
  payee_address VARCHAR(56) NOT NULL,
  asset_contract VARCHAR(56) NOT NULL,
  amount NUMERIC(38, 0) NOT NULL CHECK (amount > 0),
  decimals INTEGER NOT NULL DEFAULT 7,
  resource_id TEXT NOT NULL,
  challenge_id TEXT,
  status TEXT NOT NULL DEFAULT 'DISCOVERED' CHECK (
    status IN (
      'DISCOVERED',
      'REQUIREMENTS_RECEIVED',
      'POLICY_EVALUATED',
      'AWAITING_AUTHORIZATION',
      'AUTHORIZED',
      'SUBMITTED',
      'SETTLEMENT_PENDING',
      'CONFIRMED',
      'RECEIPT_ISSUED',
      'REJECTED',
      'EXPIRED',
      'FAILED',
      'SETTLEMENT_UNKNOWN',
      'RECONCILIATION_REQUIRED',
      'REFUNDED',
      'DISPUTED'
    )
  ),
  tx_hash CHAR(64) UNIQUE,
  ledger_sequence BIGINT,
  requirements_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  settlement_json JSONB,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payment_intents_status ON payment_intents(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_intents_payer ON payment_intents(payer_address, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_intents_resource ON payment_intents(resource_id);

CREATE TABLE IF NOT EXISTS payment_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id TEXT NOT NULL UNIQUE,
  payment_intent_id UUID NOT NULL UNIQUE REFERENCES payment_intents(id) ON DELETE CASCADE,
  protocol TEXT NOT NULL CHECK (protocol IN ('x402', 'mpp')),
  protocol_version INTEGER NOT NULL DEFAULT 2,
  scheme TEXT NOT NULL,
  network TEXT NOT NULL CHECK (network IN ('stellar:testnet')),
  payer_address VARCHAR(56) NOT NULL,
  payee_address VARCHAR(56) NOT NULL,
  asset_contract VARCHAR(56) NOT NULL,
  amount NUMERIC(38, 0) NOT NULL CHECK (amount > 0),
  decimals INTEGER NOT NULL DEFAULT 7,
  transaction_hash CHAR(64) NOT NULL UNIQUE,
  ledger_sequence BIGINT NOT NULL,
  settlement_status TEXT NOT NULL CHECK (settlement_status IN ('CONFIRMED')),
  resource_id TEXT NOT NULL,
  challenge_id TEXT,
  verification_method TEXT NOT NULL DEFAULT 'stellar-rpc',
  receipt_json JSONB NOT NULL,
  confirmed_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payment_receipts_tx ON payment_receipts(transaction_hash);
CREATE INDEX IF NOT EXISTS idx_payment_receipts_payer ON payment_receipts(payer_address, created_at DESC);

CREATE TABLE IF NOT EXISTS payment_reconciliation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_intent_id UUID NOT NULL REFERENCES payment_intents(id) ON DELETE CASCADE,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  rpc_status TEXT,
  ledger_sequence BIGINT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_payment_recon_intent ON payment_reconciliation_events(payment_intent_id, created_at DESC);
