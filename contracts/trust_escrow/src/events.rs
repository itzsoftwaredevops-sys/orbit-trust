use soroban_sdk::{contractevent, Address, BytesN};

use crate::types::EscrowState;

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgreementCreated {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub buyer_owner: Address,
    #[topic]
    pub provider_owner: Address,
    pub payment_asset: Address,
    pub payment_amount: i128,
    pub deadline: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowFunded {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub buyer_owner: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ExecutionStarted {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub provider_owner: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EvidenceSubmitted {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub provider_owner: Address,
    pub evidence_commitment: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EvidenceVerified {
    #[topic]
    pub agreement_id: BytesN<32>,
    pub verifier: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DeliveryApproved {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub buyer_owner: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentReleased {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub provider_owner: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EscrowRefunded {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub buyer_owner: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgreementCancelled {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub buyer_owner: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DisputeRaised {
    #[topic]
    pub agreement_id: BytesN<32>,
    pub actor: Address,
    pub reason_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct DisputeResolved {
    #[topic]
    pub agreement_id: BytesN<32>,
    #[topic]
    pub arbitrator: Address,
    pub buyer_payout: i128,
    pub provider_payout: i128,
    pub final_state: EscrowState,
}
