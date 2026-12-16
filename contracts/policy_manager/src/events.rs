use soroban_sdk::{contractevent, Address, BytesN};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyCreated {
    #[topic]
    pub policy_id: BytesN<32>,
    #[topic]
    pub agent_id: BytesN<32>,
    pub owner: Address,
    pub allowed_asset: Address,
    pub max_per_tx: i128,
    pub max_cumulative: i128,
    pub valid_from: u64,
    pub expires_at: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyUpdated {
    #[topic]
    pub policy_id: BytesN<32>,
    pub owner: Address,
    pub max_per_tx: i128,
    pub max_cumulative: i128,
    pub expires_at: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyPaused {
    #[topic]
    pub policy_id: BytesN<32>,
    pub actor: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyActivated {
    #[topic]
    pub policy_id: BytesN<32>,
    pub actor: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyRevoked {
    #[topic]
    pub policy_id: BytesN<32>,
    pub actor: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SpendAuthorized {
    #[topic]
    pub policy_id: BytesN<32>,
    #[topic]
    pub request_id: BytesN<32>,
    pub counterparty: Address,
    pub amount: i128,
    pub reserved_total: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SpendRecorded {
    #[topic]
    pub policy_id: BytesN<32>,
    #[topic]
    pub request_id: BytesN<32>,
    pub amount: i128,
    pub spent_total: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ReservationReleased {
    #[topic]
    pub policy_id: BytesN<32>,
    #[topic]
    pub request_id: BytesN<32>,
    pub amount: i128,
    pub reserved_total: i128,
}
