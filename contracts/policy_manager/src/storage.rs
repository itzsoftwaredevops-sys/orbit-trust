use soroban_sdk::{contracttype, Address, BytesN, Env};

use crate::types::{SpendReservation, SpendingPolicy};

pub const INSTANCE_LIFETIME_THRESHOLD: u32 = 17_280;
pub const INSTANCE_BUMP_AMOUNT: u32 = 518_400;
pub const PERSISTENT_LIFETIME_THRESHOLD: u32 = 17_280;
pub const PERSISTENT_BUMP_AMOUNT: u32 = 518_400;

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Admin,
    AuthorizedSpender(Address),
    Policy(BytesN<32>),
    Reservation(BytesN<32>),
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

pub fn set_authorized_spender(env: &Env, spender: &Address, allowed: bool) {
    env.storage()
        .instance()
        .set(&DataKey::AuthorizedSpender(spender.clone()), &allowed);
    extend_instance_ttl(env);
}

pub fn is_authorized_spender(env: &Env, spender: &Address) -> bool {
    env.storage()
        .instance()
        .get(&DataKey::AuthorizedSpender(spender.clone()))
        .unwrap_or(false)
}

pub fn has_policy(env: &Env, policy_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Policy(policy_id.clone()))
}

pub fn get_policy(env: &Env, policy_id: &BytesN<32>) -> Option<SpendingPolicy> {
    env.storage()
        .persistent()
        .get(&DataKey::Policy(policy_id.clone()))
}

pub fn put_policy(env: &Env, policy: &SpendingPolicy) {
    let key = DataKey::Policy(policy.policy_id.clone());
    env.storage().persistent().set(&key, policy);
    env.storage().persistent().extend_ttl(
        &key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}

pub fn has_reservation(env: &Env, request_id: &BytesN<32>) -> bool {
    env.storage()
        .persistent()
        .has(&DataKey::Reservation(request_id.clone()))
}

pub fn get_reservation(env: &Env, request_id: &BytesN<32>) -> Option<SpendReservation> {
    env.storage()
        .persistent()
        .get(&DataKey::Reservation(request_id.clone()))
}

pub fn put_reservation(env: &Env, reservation: &SpendReservation) {
    let key = DataKey::Reservation(reservation.request_id.clone());
    env.storage().persistent().set(&key, reservation);
    env.storage().persistent().extend_ttl(
        &key,
        PERSISTENT_LIFETIME_THRESHOLD,
        PERSISTENT_BUMP_AMOUNT,
    );
}
