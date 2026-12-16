-- ORBIT TRUST Phase 7: ReputationRegistry, Verifiable Agent History & Trust Scoring
-- Reversible migration: 0003_reputation_registry.sql
-- Stellar Testnet ReputationRegistry contract is authoritative for on-chain reputation records.
-- PostgreSQL stores indexed projections, explainable off-chain scores, and Anti-Sybil flags.

CREATE TABLE IF NOT EXISTS reputation_issuers (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  network               TEXT NOT NULL DEFAULT 'testnet',
  contract_id           TEXT NOT NULL,
  issuer_address        TEXT NOT NULL,
  status                TEXT NOT NULL CHECK (status IN ('ACTIVE','SUSPENDED','REVOKED')),
  allowed_sources_mask  INTEGER NOT NULL CHECK (allowed_sources_mask >= 0),
  tx_hash               TEXT,
  ledger_sequence       BIGINT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (network, contract_id, issuer_address)
);

CREATE TABLE IF NOT EXISTS reputation_records (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  record_id_hex           TEXT NOT NULL UNIQUE,
  network                 TEXT NOT NULL DEFAULT 'testnet',
  contract_id             TEXT NOT NULL,
  agent_id_hex            TEXT NOT NULL,
  counterparty_id_hex     TEXT,
  source_type             TEXT NOT NULL CHECK (source_type IN (
    'ESCROW_AGREEMENT','PAYMENT_SETTLEMENT','VERIFIED_EXECUTION',
    'DISPUTE_RESOLUTION','REFUND','CANCELLATION','VERIFIED_FAILURE'
  )),
  source_id_hex           TEXT NOT NULL,
  outcome                 TEXT NOT NULL CHECK (outcome IN (
    'COMPLETED','SETTLED','DISPUTED','RESOLVED_FOR_BUYER',
    'RESOLVED_FOR_PROVIDER','REFUNDED','CANCELLED','FAILED'
  )),
  evidence_hash_hex       TEXT NOT NULL,
  amount_stroops          BIGINT NOT NULL DEFAULT 0 CHECK (amount_stroops >= 0),
  issuer_address          TEXT NOT NULL,
  tx_hash                 TEXT NOT NULL,
  ledger_sequence         BIGINT NOT NULL,
  schema_version          INTEGER NOT NULL DEFAULT 1,
  superseded_by_record_id TEXT,
  verification_status     TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (verification_status IN ('PENDING','CONFIRMED','RECONCILIATION_REQUIRED')),
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (network, contract_id, agent_id_hex, source_type, source_id_hex)
);

CREATE INDEX IF NOT EXISTS idx_reputation_records_agent ON reputation_records (agent_id_hex, ledger_sequence DESC);
CREATE INDEX IF NOT EXISTS idx_reputation_records_tx ON reputation_records (tx_hash);
CREATE INDEX IF NOT EXISTS idx_reputation_records_source ON reputation_records (source_type, source_id_hex);

CREATE TABLE IF NOT EXISTS agent_reputation_summaries (
  agent_id_hex          TEXT PRIMARY KEY,
  network               TEXT NOT NULL DEFAULT 'testnet',
  contract_id           TEXT NOT NULL,
  total_records         INTEGER NOT NULL DEFAULT 0,
  completions           INTEGER NOT NULL DEFAULT 0,
  settlements           INTEGER NOT NULL DEFAULT 0,
  disputes              INTEGER NOT NULL DEFAULT 0,
  resolved_for_buyer    INTEGER NOT NULL DEFAULT 0,
  resolved_for_provider INTEGER NOT NULL DEFAULT 0,
  refunds               INTEGER NOT NULL DEFAULT 0,
  cancellations         INTEGER NOT NULL DEFAULT 0,
  failures              INTEGER NOT NULL DEFAULT 0,
  unique_counterparties INTEGER NOT NULL DEFAULT 0,
  total_settled_stroops BIGINT NOT NULL DEFAULT 0,
  last_verified_ledger  BIGINT,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reputation_score_snapshots (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id_hex              TEXT NOT NULL,
  score_version             TEXT NOT NULL DEFAULT 'reputation-score-v1',
  composite_score_bps       INTEGER NOT NULL CHECK (composite_score_bps >= 0 AND composite_score_bps <= 10000),
  confidence_tier           TEXT NOT NULL CHECK (confidence_tier IN ('INSUFFICIENT_HISTORY','LOW_CONFIDENCE','MODERATE_CONFIDENCE','HIGH_CONFIDENCE')),
  anti_sybil_classification TEXT NOT NULL CHECK (anti_sybil_classification IN ('NORMAL','LOW_CONFIDENCE','SUSPICIOUS_PATTERN','UNDER_REVIEW','VERIFIED_VIOLATION')),
  verified_record_count     INTEGER NOT NULL DEFAULT 0,
  unique_counterparties     INTEGER NOT NULL DEFAULT 0,
  components_json           JSONB NOT NULL,
  flags_json                JSONB NOT NULL DEFAULT '[]'::jsonb,
  computed_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reputation_scores_agent ON reputation_score_snapshots (agent_id_hex, computed_at DESC);

CREATE TABLE IF NOT EXISTS reputation_flags (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id_hex    TEXT NOT NULL,
  flag_type       TEXT NOT NULL,
  classification  TEXT NOT NULL CHECK (classification IN ('NORMAL','LOW_CONFIDENCE','SUSPICIOUS_PATTERN','UNDER_REVIEW','VERIFIED_VIOLATION')),
  details_json    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reputation_flags_agent ON reputation_flags (agent_id_hex, created_at DESC);
