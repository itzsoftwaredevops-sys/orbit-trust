use soroban_sdk::{contracttype, Address, BytesN};

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum EscrowState {
    Created = 1,
    Funded = 2,
    InProgress = 3,
    EvidenceSubmitted = 4,
    Approved = 5,
    Settled = 6,
    Disputed = 7,
    Refunded = 8,
    Cancelled = 9,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Agreement {
    pub agreement_id: BytesN<32>,
    pub buyer_agent: BytesN<32>,
    pub provider_agent: BytesN<32>,
    pub buyer_owner: Address,
    pub provider_owner: Address,
    pub arbitrator: Address,
    pub payment_asset: Address,
    pub payment_amount: i128,
    pub funded_amount: i128,
    pub released_amount: i128,
    pub refunded_amount: i128,
    pub task_description_hash: BytesN<32>,
    pub acceptance_criteria_hash: BytesN<32>,
    pub evidence_commitment: Option<BytesN<32>>,
    pub evidence_verified: bool,
    pub dispute_reason_hash: Option<BytesN<32>>,
    pub deadline: u64,
    pub state: EscrowState,
    pub creation_ledger: u32,
    pub created_at: u64,
    pub updated_at: u64,
    pub transition_count: u32,
}
