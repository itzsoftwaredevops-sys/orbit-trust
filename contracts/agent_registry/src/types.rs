use soroban_sdk::{contracttype, Address, BytesN, String};

pub const MAX_METADATA_URI_LEN: u32 = 256;

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum AgentStatus {
    Active = 1,
    Suspended = 2,
    Revoked = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentRecord {
    pub agent_id: BytesN<32>,
    pub owner: Address,
    pub key_commitment: BytesN<32>,
    pub key_version: u32,
    pub metadata_uri: String,
    pub metadata_hash: BytesN<32>,
    pub status: AgentStatus,
    pub registration_ledger: u32,
    pub created_at: u64,
    pub updated_at: u64,
}
