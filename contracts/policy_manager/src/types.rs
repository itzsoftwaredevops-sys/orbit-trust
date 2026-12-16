use soroban_sdk::{contracttype, Address, BytesN, Vec};

pub const MAX_COUNTERPARTIES: u32 = 32;

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum PolicyStatus {
    Active = 1,
    Paused = 2,
    Revoked = 3,
}

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ReservationStatus {
    Reserved = 1,
    Committed = 2,
    Released = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SpendingPolicy {
    pub policy_id: BytesN<32>,
    pub agent_id: BytesN<32>,
    pub owner: Address,
    pub allowed_asset: Address,
    pub max_per_tx: i128,
    pub max_cumulative: i128,
    /// Empty vector permits any counterparty; non-empty enforces a strict allowlist.
    pub allowed_counterparties: Vec<Address>,
    pub valid_from: u64,
    pub expires_at: u64,
    pub spent_amount: i128,
    pub reserved_amount: i128,
    pub status: PolicyStatus,
    pub created_at: u64,
    pub updated_at: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SpendReservation {
    pub request_id: BytesN<32>,
    pub policy_id: BytesN<32>,
    pub asset: Address,
    pub counterparty: Address,
    pub amount: i128,
    pub status: ReservationStatus,
    pub created_at: u64,
}
