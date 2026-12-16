use soroban_sdk::{contractevent, Address, BytesN};

use crate::types::{ReputationOutcome, ReputationSourceType};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RegistryInitialized {
    #[topic]
    pub admin: Address,
    pub ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct RegistryConfigurationUpdated {
    #[topic]
    pub admin: Address,
    pub trust_escrow: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IssuerAuthorized {
    #[topic]
    pub issuer: Address,
    pub allowed_sources_mask: u32,
    pub admin: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IssuerSuspended {
    #[topic]
    pub issuer: Address,
    pub admin: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IssuerRevoked {
    #[topic]
    pub issuer: Address,
    pub admin: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReputationRecordCreated {
    #[topic]
    pub record_id: BytesN<32>,
    #[topic]
    pub agent_id: BytesN<32>,
    #[topic]
    pub source_id: BytesN<32>,
    pub source_type: ReputationSourceType,
    pub outcome: ReputationOutcome,
    pub evidence_hash: BytesN<32>,
    pub amount: i128,
    pub issuer: Address,
    pub ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReputationRecordSuperseded {
    #[topic]
    pub original_record_id: BytesN<32>,
    #[topic]
    pub new_record_id: BytesN<32>,
    #[topic]
    pub agent_id: BytesN<32>,
    pub new_outcome: ReputationOutcome,
    pub new_evidence_hash: BytesN<32>,
    pub issuer: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentReputationUpdated {
    #[topic]
    pub agent_id: BytesN<32>,
    pub total_records: u32,
    pub completions: u32,
    pub settlements: u32,
    pub disputes: u32,
    pub total_settled_amount: i128,
}
