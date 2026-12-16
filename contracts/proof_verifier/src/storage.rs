use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::types::{Groth16VerifyingKey, VerificationRecord};

pub const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
pub const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
pub const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
pub const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    VerificationCount,
    Circuit(BytesN<32>),
    Verification(BytesN<32>),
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

pub fn get_verification_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::VerificationCount)
        .unwrap_or(0)
}

pub fn set_verification_count(env: &Env, count: u64) {
    env.storage()
        .instance()
        .set(&DataKey::VerificationCount, &count);
    extend_instance_ttl(env);
}

pub fn has_circuit(env: &Env, circuit_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Circuit(circuit_id.clone()))
}

pub fn get_circuit(env: &Env, circuit_id: &BytesN<32>) -> Option<Groth16VerifyingKey> {
    env.storage()
        .persistent()
        .get(&DataKey::Circuit(circuit_id.clone()))
}

pub fn put_circuit(env: &Env, circuit_id: &BytesN<32>, vk: &Groth16VerifyingKey) {
    let key = DataKey::Circuit(circuit_id.clone());
    env.storage().persistent().set(&key, vk);
    env.storage().persistent().extend_ttl(
        &key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}

pub fn has_verification(env: &Env, proof_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Verification(proof_id.clone()))
}

pub fn get_verification(env: &Env, proof_id: &BytesN<32>) -> Option<VerificationRecord> {
    env.storage()
        .persistent()
        .get(&DataKey::Verification(proof_id.clone()))
}

pub fn put_verification(env: &Env, record: &VerificationRecord) {
    let key = DataKey::Verification(record.proof_id.clone());
    env.storage().persistent().set(&key, record);
    env.storage().persistent().extend_ttl(
        &key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}
