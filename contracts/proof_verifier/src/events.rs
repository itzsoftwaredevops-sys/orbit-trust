use soroban_sdk::{contractevent, Address, BytesN};

use crate::types::ProofType;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CircuitRegistered {
    #[topic]
    pub circuit_id: BytesN<32>,
    pub admin: Address,
    pub public_inputs_count: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct CircuitRevoked {
    #[topic]
    pub circuit_id: BytesN<32>,
    pub admin: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ProofVerified {
    #[topic]
    pub proof_id: BytesN<32>,
    #[topic]
    pub agent_id: BytesN<32>,
    #[topic]
    pub agreement_id: BytesN<32>,
    pub proof_type: ProofType,
    pub statement_hash: BytesN<32>,
    pub verified_ledger: u32,
}
