use soroban_sdk::{contractevent, Address, BytesN, String};

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentRegistered {
    #[topic]
    pub agent_id: BytesN<32>,
    #[topic]
    pub owner: Address,
    pub key_commitment: BytesN<32>,
    pub metadata_hash: BytesN<32>,
    pub registration_ledger: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentUpdated {
    #[topic]
    pub agent_id: BytesN<32>,
    #[topic]
    pub owner: Address,
    pub metadata_uri: String,
    pub metadata_hash: BytesN<32>,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OwnershipTransferred {
    #[topic]
    pub agent_id: BytesN<32>,
    pub previous_owner: Address,
    pub new_owner: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentSuspended {
    #[topic]
    pub agent_id: BytesN<32>,
    pub actor: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentReactivated {
    #[topic]
    pub agent_id: BytesN<32>,
    pub actor: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentRevoked {
    #[topic]
    pub agent_id: BytesN<32>,
    pub actor: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct AgentKeyRotated {
    #[topic]
    pub agent_id: BytesN<32>,
    #[topic]
    pub owner: Address,
    pub previous_key_commitment: BytesN<32>,
    pub new_key_commitment: BytesN<32>,
    pub key_version: u32,
}
