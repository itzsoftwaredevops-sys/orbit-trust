use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::types::{AgentReputationSummary, IssuerRecord, ReputationRecord, ReputationSourceType};

const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    TrustEscrow,
    TotalRecordCount,
    Issuer(Address),
    Record(BytesN<32>),
    SourceUsed(BytesN<32>, ReputationSourceType, BytesN<32>),
    AgentSummary(BytesN<32>),
    AgentRecordAt(BytesN<32>, u32),
}

pub fn extend_instance_ttl(env: &Env) {
    env.storage()
        .instance()
        .extend_ttl(INSTANCE_LIFETIME_THRESHOLD, INSTANCE_BUMP_AMOUNT);
}

fn extend_persistent_ttl(env: &Env, key: &DataKey) {
    env.storage().persistent().extend_ttl(
        key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}

pub fn has_admin(env: &Env) -> bool {
    env.storage().instance().has(&DataKey::Admin)
}

pub fn set_admin(env: &Env, admin: &Address) {
    env.storage().instance().set(&DataKey::Admin, admin);
    extend_instance_ttl(env);
}

pub fn get_admin(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::Admin)
}

pub fn set_trust_escrow(env: &Env, contract_id: &Address) {
    env.storage()
        .instance()
        .set(&DataKey::TrustEscrow, contract_id);
    extend_instance_ttl(env);
}

pub fn get_trust_escrow(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::TrustEscrow)
}

pub fn get_total_record_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::TotalRecordCount)
        .unwrap_or(0)
}

pub fn set_total_record_count(env: &Env, count: u64) {
    env.storage()
        .instance()
        .set(&DataKey::TotalRecordCount, &count);
    extend_instance_ttl(env);
}

pub fn put_issuer(env: &Env, record: &IssuerRecord) {
    let key = DataKey::Issuer(record.issuer.clone());
    env.storage().persistent().set(&key, record);
    extend_persistent_ttl(env, &key);
}

pub fn get_issuer(env: &Env, issuer: &Address) -> Option<IssuerRecord> {
    let key = DataKey::Issuer(issuer.clone());
    env.storage().persistent().get(&key)
}

pub fn has_record(env: &Env, record_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Record(record_id.clone()))
}

pub fn put_record(env: &Env, record: &ReputationRecord) {
    let key = DataKey::Record(record.record_id.clone());
    env.storage().persistent().set(&key, record);
    extend_persistent_ttl(env, &key);
}

pub fn get_record(env: &Env, record_id: &BytesN<32>) -> Option<ReputationRecord> {
    env.storage()
        .persistent()
        .get(&DataKey::Record(record_id.clone()))
}

pub fn has_source_used(
    env: &Env,
    agent_id: &BytesN<32>,
    source_type: ReputationSourceType,
    source_id: &BytesN<32>,
) -> bool {
    let key = DataKey::SourceUsed(agent_id.clone(), source_type, source_id.clone());
    env.storage().persistent().has(&key)
}

pub fn mark_source_used(
    env: &Env,
    agent_id: &BytesN<32>,
    source_type: ReputationSourceType,
    source_id: &BytesN<32>,
) {
    let key = DataKey::SourceUsed(agent_id.clone(), source_type, source_id.clone());
    env.storage().persistent().set(&key, &true);
    extend_persistent_ttl(env, &key);
}

pub fn get_agent_summary(env: &Env, agent_id: &BytesN<32>) -> AgentReputationSummary {
    let key = DataKey::AgentSummary(agent_id.clone());
    env.storage()
        .persistent()
        .get(&key)
        .unwrap_or(AgentReputationSummary {
            agent_id: agent_id.clone(),
            total_records: 0,
            completions: 0,
            settlements: 0,
            disputes: 0,
            resolved_for_buyer: 0,
            resolved_for_provider: 0,
            refunds: 0,
            cancellations: 0,
            failures: 0,
            total_settled_amount: 0,
            last_updated_at: 0,
        })
}

pub fn put_agent_summary(env: &Env, summary: &AgentReputationSummary) {
    let key = DataKey::AgentSummary(summary.agent_id.clone());
    env.storage().persistent().set(&key, summary);
    extend_persistent_ttl(env, &key);
}

pub fn put_agent_record_index(
    env: &Env,
    agent_id: &BytesN<32>,
    index: u32,
    record_id: &BytesN<32>,
) {
    let key = DataKey::AgentRecordAt(agent_id.clone(), index);
    env.storage().persistent().set(&key, record_id);
    extend_persistent_ttl(env, &key);
}

pub fn get_agent_record_index(env: &Env, agent_id: &BytesN<32>, index: u32) -> Option<BytesN<32>> {
    let key = DataKey::AgentRecordAt(agent_id.clone(), index);
    env.storage().persistent().get(&key)
}
