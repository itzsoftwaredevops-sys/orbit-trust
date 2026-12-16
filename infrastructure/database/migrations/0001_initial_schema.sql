-- =============================================================================
-- ORBIT TRUST — Migration 0001: Initial Phase 3 PostgreSQL Schema
-- Authoritative financial state lives on Stellar Testnet (Soroban).
-- PostgreSQL serves as the application database, query index, and audit store.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Users (application accounts — separate from Stellar wallet custody)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'operator', 'admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Sessions (SHA-256 hashed bearer tokens; never store plaintext tokens)
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL UNIQUE,
  user_agent TEXT,
  ip_address TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

-- 3. Wallet Accounts (non-custodial Stellar public keys linked to users)
CREATE TABLE IF NOT EXISTS wallet_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  public_key VARCHAR(56) NOT NULL,
  label TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (network, public_key)
);
CREATE INDEX IF NOT EXISTS idx_wallet_accounts_user_id ON wallet_accounts(user_id);

-- 4. Agents (indexed & application view of AgentRegistry records)
CREATE TABLE IF NOT EXISTS agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id_hex CHAR(64) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  contract_id VARCHAR(56) NOT NULL,
  owner_public_key VARCHAR(56) NOT NULL,
  key_commitment_hex CHAR(64) NOT NULL,
  key_version INTEGER NOT NULL DEFAULT 1,
  metadata_uri TEXT NOT NULL,
  metadata_hash_hex CHAR(64) NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'REVOKED')),
  chain_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (chain_status IN ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED', 'RECONCILIATION_REQUIRED')),
  registration_ledger BIGINT,
  last_tx_hash CHAR(64),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_agents_user_id ON agents(user_id);
CREATE INDEX IF NOT EXISTS idx_agents_owner_pub ON agents(owner_public_key);
CREATE INDEX IF NOT EXISTS idx_agents_status_created ON agents(status, created_at DESC);

-- 5. Agent Keys (key rotation audit trail)
CREATE TABLE IF NOT EXISTS agent_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  key_commitment_hex CHAR(64) NOT NULL,
  key_version INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  tx_hash CHAR(64),
  ledger_sequence BIGINT,
  rotated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agent_id, key_version)
);
CREATE INDEX IF NOT EXISTS idx_agent_keys_agent_id ON agent_keys(agent_id);

-- 6. Policies (indexed & application view of PolicyManager records)
CREATE TABLE IF NOT EXISTS policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id_hex CHAR(64) NOT NULL UNIQUE,
  agent_id UUID REFERENCES agents(id) ON DELETE SET NULL,
  agent_id_hex CHAR(64) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  contract_id VARCHAR(56) NOT NULL,
  owner_public_key VARCHAR(56) NOT NULL,
  allowed_asset VARCHAR(56) NOT NULL,
  max_per_tx NUMERIC(38, 0) NOT NULL CHECK (max_per_tx > 0),
  max_cumulative NUMERIC(38, 0) NOT NULL CHECK (max_cumulative >= max_per_tx),
  spent_amount NUMERIC(38, 0) NOT NULL DEFAULT 0 CHECK (spent_amount >= 0),
  reserved_amount NUMERIC(38, 0) NOT NULL DEFAULT 0 CHECK (reserved_amount >= 0),
  allowed_counterparties JSONB NOT NULL DEFAULT '[]'::jsonb,
  valid_from TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED', 'REVOKED')),
  chain_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (chain_status IN ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED', 'RECONCILIATION_REQUIRED')),
  last_tx_hash CHAR(64),
  last_ledger BIGINT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_policies_agent_id ON policies(agent_id);
CREATE INDEX IF NOT EXISTS idx_policies_user_id ON policies(user_id);
CREATE INDEX IF NOT EXISTS idx_policies_status_expires ON policies(status, expires_at);

-- 7. Agreements (indexed & application view of TrustEscrow agreements)
CREATE TABLE IF NOT EXISTS agreements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id_hex CHAR(64) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  contract_id VARCHAR(56) NOT NULL,
  buyer_agent_hex CHAR(64) NOT NULL,
  provider_agent_hex CHAR(64) NOT NULL,
  buyer_owner VARCHAR(56) NOT NULL,
  provider_owner VARCHAR(56) NOT NULL,
  arbitrator VARCHAR(56) NOT NULL,
  payment_asset VARCHAR(56) NOT NULL,
  payment_amount NUMERIC(38, 0) NOT NULL CHECK (payment_amount > 0),
  task_description_hash CHAR(64) NOT NULL,
  acceptance_criteria_hash CHAR(64) NOT NULL,
  deadline TIMESTAMPTZ NOT NULL,
  state TEXT NOT NULL DEFAULT 'CREATED' CHECK (
    state IN ('CREATED', 'FUNDED', 'IN_PROGRESS', 'EVIDENCE_SUBMITTED', 'APPROVED', 'SETTLED', 'DISPUTED', 'REFUNDED', 'CANCELLED')
  ),
  chain_status TEXT NOT NULL DEFAULT 'PENDING' CHECK (chain_status IN ('PENDING', 'SUBMITTED', 'CONFIRMED', 'FAILED', 'RECONCILIATION_REQUIRED')),
  creation_ledger BIGINT,
  last_tx_hash CHAR(64),
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_agreements_user_id ON agreements(user_id);
CREATE INDEX IF NOT EXISTS idx_agreements_state_created ON agreements(state, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agreements_buyer_provider ON agreements(buyer_owner, provider_owner);

-- 8. Escrows (financial accounting projection linked 1:1 to agreements)
CREATE TABLE IF NOT EXISTS escrows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id UUID NOT NULL UNIQUE REFERENCES agreements(id) ON DELETE CASCADE,
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  contract_id VARCHAR(56) NOT NULL,
  payment_asset VARCHAR(56) NOT NULL,
  funded_amount NUMERIC(38, 0) NOT NULL DEFAULT 0 CHECK (funded_amount >= 0),
  released_amount NUMERIC(38, 0) NOT NULL DEFAULT 0 CHECK (released_amount >= 0),
  refunded_amount NUMERIC(38, 0) NOT NULL DEFAULT 0 CHECK (refunded_amount >= 0),
  state TEXT NOT NULL DEFAULT 'CREATED' CHECK (
    state IN ('CREATED', 'FUNDED', 'IN_PROGRESS', 'EVIDENCE_SUBMITTED', 'APPROVED', 'SETTLED', 'DISPUTED', 'REFUNDED', 'CANCELLED')
  ),
  transition_count INTEGER NOT NULL DEFAULT 1,
  last_tx_hash CHAR(64),
  last_ledger BIGINT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_escrows_state ON escrows(state);

-- 9. Evidence (off-chain evidence metadata anchored by on-chain SHA-256 commitment)
CREATE TABLE IF NOT EXISTS evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agreement_id UUID NOT NULL REFERENCES agreements(id) ON DELETE CASCADE,
  submitted_by VARCHAR(56) NOT NULL,
  evidence_commitment_hex CHAR(64) NOT NULL,
  storage_uri TEXT,
  is_verified_on_chain BOOLEAN NOT NULL DEFAULT FALSE,
  tx_hash CHAR(64),
  ledger_sequence BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (agreement_id, evidence_commitment_hex)
);
CREATE INDEX IF NOT EXISTS idx_evidence_agreement_id ON evidence(agreement_id);

-- 10. Transactions (explicit transaction lifecycle tracking)
CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  tx_hash CHAR(64) UNIQUE,
  contract_id VARCHAR(56) NOT NULL,
  method TEXT NOT NULL,
  source_public_key VARCHAR(56),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  entity_type TEXT,
  entity_id TEXT,
  status TEXT NOT NULL DEFAULT 'CREATED' CHECK (
    status IN (
      'CREATED',
      'SIMULATED',
      'AWAITING_SIGNATURE',
      'SUBMITTED',
      'CONFIRMED',
      'SIMULATION_FAILED',
      'SIGNATURE_REJECTED',
      'SUBMISSION_FAILED',
      'EXPIRED',
      'FAILED',
      'CONFIRMATION_TIMEOUT',
      'RECONCILIATION_REQUIRED'
    )
  ),
  ledger_sequence BIGINT,
  unsigned_xdr TEXT,
  result_json JSONB,
  error_message TEXT,
  idempotency_key TEXT UNIQUE,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_transactions_contract_method ON transactions(contract_id, method);
CREATE INDEX IF NOT EXISTS idx_transactions_status_created ON transactions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_entity ON transactions(entity_type, entity_id);

-- 11. Contract Events (authoritative Soroban RPC events with deterministic deduplication)
CREATE TABLE IF NOT EXISTS contract_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_uid TEXT NOT NULL UNIQUE,
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  contract_id VARCHAR(56) NOT NULL,
  contract_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  tx_hash CHAR(64) NOT NULL,
  ledger_sequence BIGINT NOT NULL,
  ledger_closed_at TIMESTAMPTZ,
  paging_token TEXT,
  topics_json JSONB NOT NULL,
  payload_json JSONB NOT NULL,
  tx_verified BOOLEAN NOT NULL DEFAULT FALSE,
  tx_status TEXT NOT NULL DEFAULT 'UNKNOWN',
  indexed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contract_events_contract_ledger ON contract_events(contract_id, ledger_sequence DESC);
CREATE INDEX IF NOT EXISTS idx_contract_events_type_ledger ON contract_events(event_type, ledger_sequence DESC);
CREATE INDEX IF NOT EXISTS idx_contract_events_tx_hash ON contract_events(tx_hash);

-- 12. Indexer Cursors (crash-safe cursor persistence per network/contract)
CREATE TABLE IF NOT EXISTS indexer_cursors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network TEXT NOT NULL DEFAULT 'testnet' CHECK (network IN ('testnet')),
  contract_id VARCHAR(56) NOT NULL,
  contract_name TEXT NOT NULL,
  last_processed_ledger BIGINT NOT NULL,
  last_paging_token TEXT,
  events_indexed_total BIGINT NOT NULL DEFAULT 0,
  last_run_status TEXT NOT NULL DEFAULT 'IDLE' CHECK (last_run_status IN ('IDLE', 'RUNNING', 'OK', 'ERROR')),
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (network, contract_id)
);

-- 13. Audit Events (security and operator audit log)
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  correlation_id TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('ALLOWED', 'DENIED', 'ERROR')),
  ip_address TEXT,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_user_created ON audit_events(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_events_action ON audit_events(action, created_at DESC);

-- Operational Idempotency Store (protects mutating API endpoints against duplicate requests)
CREATE TABLE IF NOT EXISTS idempotency_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key_hash CHAR(64) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  status_code INTEGER NOT NULL,
  response_body JSONB NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_idempotency_expires ON idempotency_keys(expires_at);
