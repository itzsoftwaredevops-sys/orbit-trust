-- Reversible rollback for 0003_reputation_registry.sql
DROP TABLE IF EXISTS reputation_flags;
DROP TABLE IF EXISTS reputation_score_snapshots;
DROP TABLE IF EXISTS agent_reputation_summaries;
DROP TABLE IF EXISTS reputation_records;
DROP TABLE IF EXISTS reputation_issuers;
