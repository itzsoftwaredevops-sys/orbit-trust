use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::types::AgentRecord;

/// Storage TTL policy: bump to ~30 days (518,400 ledgers @ ~5s/ledger) whenever TTL < ~1 day.
pub const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
pub const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
pub const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
pub const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    AgentCount,
    Agent(BytesN<32>),
}

pub fn extend_instance_ttl(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

pub fn has_admin(env: &Env) -> bool {
    env.storage().instance().has(&DataKey::Admin)
}

pub fn get_admin(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Admin)
}

pub fn set_admin(env: &Env, admin: &Address) {
    env.storage().instance().set(&DataKey::Admin, admin);
    extend_instance_ttl(env);
}

pub fn get_agent_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::AgentCount)
        .unwrap_or(0)
}

pub fn set_agent_count(env: &Env, count: u64) {
    env.storage().instance().set(&DataKey::AgentCount, &count);
    extend_instance_ttl(env);
}

pub fn has_agent(env: &Env, agent_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Agent(agent_id.clone()))
}

pub fn get_agent(env: &Env, agent_id: &BytesN<32>) -> Option<AgentRecord> {
    let key = DataKey::Agent(agent_id.clone());
    env.storage().persistent().get(&key)
}

pub fn put_agent(env: &Env, record: &AgentRecord) {
    let key = DataKey::Agent(record.agent_id.clone());
    env.storage().persistent().set(&key, record);
    env.storage().persistent().extend_ttl(
        &key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}
