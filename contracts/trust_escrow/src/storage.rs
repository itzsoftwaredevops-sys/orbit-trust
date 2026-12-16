use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::types::Agreement;

pub const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
pub const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
pub const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
pub const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    ProofVerifier,
    AgreementCount,
    Agreement(BytesN<32>),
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

pub fn get_proof_verifier(env: &Env) -> Option<Address> {
    env.storage().instance().get(&DataKey::ProofVerifier)
}

pub fn set_proof_verifier(env: &Env, verifier: &Address) {
    env.storage()
        .instance()
        .set(&DataKey::ProofVerifier, verifier);
    extend_instance_ttl(env);
}

pub fn get_agreement_count(env: &Env) -> u64 {
    env.storage()
        .instance()
        .get(&DataKey::AgreementCount)
        .unwrap_or(0)
}

pub fn set_agreement_count(env: &Env, count: u64) {
    env.storage()
        .instance()
        .set(&DataKey::AgreementCount, &count);
    extend_instance_ttl(env);
}

pub fn has_agreement(env: &Env, agreement_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Agreement(agreement_id.clone()))
}

pub fn get_agreement(env: &Env, agreement_id: &BytesN<32>) -> Option<Agreement> {
    env.storage()
        .persistent()
        .get(&DataKey::Agreement(agreement_id.clone()))
}

pub fn put_agreement(env: &Env, agreement: &Agreement) {
    let key = DataKey::Agreement(agreement.agreement_id.clone());
    env.storage().persistent().set(&key, agreement);
    env.storage().persistent().extend_ttl(
        &key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}
