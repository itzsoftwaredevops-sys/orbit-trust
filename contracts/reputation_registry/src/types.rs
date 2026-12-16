use soroban_sdk::{contracttype, Address, BytesN};

pub const RECORD_SCHEMA_VERSION: u32 = 1;
pub const MAX_PAGE_LIMIT: u32 = 50;
pub const ALL_SOURCES_MASK: u32 = 0b111_1111; // 7 source types (bits 0..=6)

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ReputationSourceType {
    EscrowAgreement = 0,
    PaymentSettlement = 1,
    VerifiedExecution = 2,
    DisputeResolution = 3,
    Refund = 4,
    Cancellation = 5,
    VerifiedFailure = 6,
}

impl ReputationSourceType {
    pub fn permission_bit(self) -> u32 {
        1u32 << (self as u32)
    }
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ReputationOutcome {
    Completed = 0,
    Settled = 1,
    Disputed = 2,
    ResolvedForBuyer = 3,
    ResolvedForProvider = 4,
    Refunded = 5,
    Cancelled = 6,
    Failed = 7,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum IssuerStatus {
    Active = 0,
    Suspended = 1,
    Revoked = 2,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IssuerRecord {
    pub issuer: Address,
    pub status: IssuerStatus,
    pub allowed_sources_mask: u32,
    pub registered_at: u64,
    pub updated_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReputationRecord {
    pub record_id: BytesN<32>,
    pub agent_id: BytesN<32>,
    pub counterparty_id: Option<BytesN<32>>,
    pub source_type: ReputationSourceType,
    pub source_id: BytesN<32>,
    pub outcome: ReputationOutcome,
    pub evidence_hash: BytesN<32>,
    pub amount: i128,
    pub issuer: Address,
    pub created_at: u64,
    pub ledger: u32,
    pub schema_version: u32,
    pub superseded_by: Option<BytesN<32>>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentReputationSummary {
    pub agent_id: BytesN<32>,
    pub total_records: u32,
    pub completions: u32,
    pub settlements: u32,
    pub disputes: u32,
    pub resolved_for_buyer: u32,
    pub resolved_for_provider: u32,
    pub refunds: u32,
    pub cancellations: u32,
    pub failures: u32,
    pub total_settled_amount: i128,
    pub last_updated_at: u64,
}
