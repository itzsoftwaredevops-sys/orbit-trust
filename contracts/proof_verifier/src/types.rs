use soroban_sdk::{contracttype, BytesN, Vec};

pub const MAX_MESSAGE_BYTES: u32 = 4096;
pub const MAX_ML_DSA_CONTEXT_BYTES: u32 = 255;
pub const MAX_ZK_PUBLIC_INPUTS: u32 = 16;

#[contracttype]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum ProofType {
    Ed25519 = 1,
    MlDsa44 = 2,
    Groth16Bn254 = 3,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Groth16VerifyingKey {
    pub alpha_g1: BytesN<64>,
    pub beta_g2: BytesN<128>,
    pub gamma_g2: BytesN<128>,
    pub delta_g2: BytesN<128>,
    pub ic: Vec<BytesN<64>>,
    pub revoked: bool,
    pub registered_ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Groth16Proof {
    pub a: BytesN<64>,
    pub b: BytesN<128>,
    pub c: BytesN<64>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerificationRecord {
    pub proof_id: BytesN<32>,
    pub proof_type: ProofType,
    pub agent_id: BytesN<32>,
    pub agreement_id: BytesN<32>,
    pub statement_hash: BytesN<32>,
    pub verified: bool,
    pub verified_ledger: u32,
    pub verified_at: u64,
}
