#![no_std]

pub mod errors;
pub mod events;
pub mod storage;
pub mod types;

use soroban_sdk::{contract, contractimpl, Address, BytesN, Env, Vec};

use crate::errors::PolicyError;
use crate::events::{
    PolicyActivated, PolicyCreated, PolicyPaused, PolicyRevoked, PolicyUpdated,
    ReservationReleased, SpendAuthorized, SpendRecorded,
};
use crate::types::{
    PolicyStatus, ReservationStatus, SpendReservation, SpendingPolicy, MAX_COUNTERPARTIES,
};

fn is_zero_bytes32(value: &BytesN<32>) -> bool {
    value.to_array().iter().all(|b| *b == 0)
}

fn authorize_owner_or_admin(
    env: &Env,
    policy: &SpendingPolicy,
    caller: &Address,
) -> Result<(), PolicyError> {
    caller.require_auth();
    if *caller == policy.owner {
        return Ok(());
    }
    if let Some(admin) = storage::get_admin(env) {
        if *caller == admin {
            return Ok(());
        }
    }
    Err(PolicyError::Unauthorized)
}

fn authorize_owner_or_spender(
    env: &Env,
    policy: &SpendingPolicy,
    caller: &Address,
) -> Result<(), PolicyError> {
    caller.require_auth();
    if *caller == policy.owner || storage::is_authorized_spender(env, caller) {
        return Ok(());
    }
    Err(PolicyError::Unauthorized)
}

fn evaluate_policy(
    env: &Env,
    policy: &SpendingPolicy,
    asset: &Address,
    counterparty: &Address,
    amount: i128,
) -> Result<(), PolicyError> {
    match policy.status {
        PolicyStatus::Revoked => return Err(PolicyError::PolicyRevoked),
        PolicyStatus::Paused => return Err(PolicyError::PolicyInactive),
        PolicyStatus::Active => {}
    }

    let now = env.ledger().timestamp();
    if now < policy.valid_from {
        return Err(PolicyError::PolicyNotYetActive);
    }
    if now >= policy.expires_at {
        return Err(PolicyError::PolicyExpired);
    }

    if *asset != policy.allowed_asset {
        return Err(PolicyError::AssetNotAllowed);
    }

    if !policy.allowed_counterparties.is_empty()
        && !policy.allowed_counterparties.contains(counterparty)
    {
        return Err(PolicyError::CounterpartyNotAllowed);
    }

    if amount <= 0 {
        return Err(PolicyError::InvalidAmount);
    }
    if amount > policy.max_per_tx {
        return Err(PolicyError::ExceedsPerTxLimit);
    }

    let committed_plus_reserved = policy
        .spent_amount
        .checked_add(policy.reserved_amount)
        .ok_or(PolicyError::ArithmeticOverflow)?;
    let projected = committed_plus_reserved
        .checked_add(amount)
        .ok_or(PolicyError::ArithmeticOverflow)?;
    if projected > policy.max_cumulative {
        return Err(PolicyError::ExceedsCumulativeLimit);
    }

    Ok(())
}

#[contract]
pub struct PolicyManager;

#[contractimpl]
impl PolicyManager {
    pub fn version(_env: Env) -> u32 {
        1
    }

    /// Initializes the PolicyManager administrator once.
    pub fn initialize(env: Env, admin: Address) -> Result<(), PolicyError> {
        if storage::has_admin(&env) {
            return Err(PolicyError::AlreadyInitialized);
        }
        admin.require_auth();
        storage::set_admin(&env, &admin);
        Ok(())
    }

    /// Grants or revokes permission for a protocol contract (e.g. TrustEscrow)
    /// to reserve, commit, and release spend against policies.
    pub fn set_authorized_spender(
        env: Env,
        spender: Address,
        allowed: bool,
    ) -> Result<(), PolicyError> {
        let admin = storage::get_admin(&env).ok_or(PolicyError::NotInitialized)?;
        admin.require_auth();
        storage::set_authorized_spender(&env, &spender, allowed);
        Ok(())
    }

    /// Creates a new on-chain spending policy for an autonomous agent.
    #[allow(clippy::too_many_arguments)]
    pub fn create_policy(
        env: Env,
        policy_id: BytesN<32>,
        agent_id: BytesN<32>,
        owner: Address,
        allowed_asset: Address,
        max_per_tx: i128,
        max_cumulative: i128,
        allowed_counterparties: Vec<Address>,
        valid_from: u64,
        expires_at: u64,
    ) -> Result<SpendingPolicy, PolicyError> {
        owner.require_auth();

        if is_zero_bytes32(&policy_id) || is_zero_bytes32(&agent_id) {
            return Err(PolicyError::InvalidInput);
        }
        if storage::has_policy(&env, &policy_id) {
            return Err(PolicyError::PolicyAlreadyExists);
        }
        if max_per_tx <= 0 || max_cumulative <= 0 || max_per_tx > max_cumulative {
            return Err(PolicyError::InvalidLimits);
        }
        if allowed_counterparties.len() > MAX_COUNTERPARTIES {
            return Err(PolicyError::TooManyCounterparties);
        }

        let now = env.ledger().timestamp();
        if expires_at <= valid_from || expires_at <= now {
            return Err(PolicyError::InvalidExpiry);
        }

        let policy = SpendingPolicy {
            policy_id: policy_id.clone(),
            agent_id: agent_id.clone(),
            owner: owner.clone(),
            allowed_asset: allowed_asset.clone(),
            max_per_tx,
            max_cumulative,
            allowed_counterparties,
            valid_from,
            expires_at,
            spent_amount: 0,
            reserved_amount: 0,
            status: PolicyStatus::Active,
            created_at: now,
            updated_at: now,
        };

        storage::put_policy(&env, &policy);
        storage::extend_instance_ttl(&env);

        PolicyCreated {
            policy_id,
            agent_id,
            owner,
            allowed_asset,
            max_per_tx,
            max_cumulative,
            valid_from,
            expires_at,
        }
        .publish(&env);

        Ok(policy)
    }

    /// Updates limits, counterparty allowlist, or expiry for a non-revoked policy. Owner only.
    pub fn update_policy(
        env: Env,
        policy_id: BytesN<32>,
        max_per_tx: i128,
        max_cumulative: i128,
        allowed_counterparties: Vec<Address>,
        expires_at: u64,
    ) -> Result<SpendingPolicy, PolicyError> {
        let mut policy =
            storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)?;
        policy.owner.require_auth();

        if policy.status == PolicyStatus::Revoked {
            return Err(PolicyError::PolicyRevoked);
        }
        if max_per_tx <= 0 || max_cumulative <= 0 || max_per_tx > max_cumulative {
            return Err(PolicyError::InvalidLimits);
        }
        if allowed_counterparties.len() > MAX_COUNTERPARTIES {
            return Err(PolicyError::TooManyCounterparties);
        }

        let committed_plus_reserved = policy
            .spent_amount
            .checked_add(policy.reserved_amount)
            .ok_or(PolicyError::ArithmeticOverflow)?;
        if max_cumulative < committed_plus_reserved {
            return Err(PolicyError::InvalidLimits);
        }

        let now = env.ledger().timestamp();
        if expires_at <= policy.valid_from || expires_at <= now {
            return Err(PolicyError::InvalidExpiry);
        }

        policy.max_per_tx = max_per_tx;
        policy.max_cumulative = max_cumulative;
        policy.allowed_counterparties = allowed_counterparties;
        policy.expires_at = expires_at;
        policy.updated_at = now;

        storage::put_policy(&env, &policy);
        storage::extend_instance_ttl(&env);

        PolicyUpdated {
            policy_id,
            owner: policy.owner.clone(),
            max_per_tx,
            max_cumulative,
            expires_at,
        }
        .publish(&env);

        Ok(policy)
    }

    /// Temporarily pauses an active policy. Callable by owner or admin.
    pub fn pause_policy(
        env: Env,
        policy_id: BytesN<32>,
        caller: Address,
    ) -> Result<SpendingPolicy, PolicyError> {
        let mut policy =
            storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)?;
        authorize_owner_or_admin(&env, &policy, &caller)?;

        match policy.status {
            PolicyStatus::Revoked => return Err(PolicyError::PolicyRevoked),
            PolicyStatus::Paused => return Err(PolicyError::PolicyInactive),
            PolicyStatus::Active => {}
        }

        policy.status = PolicyStatus::Paused;
        policy.updated_at = env.ledger().timestamp();
        storage::put_policy(&env, &policy);
        storage::extend_instance_ttl(&env);

        PolicyPaused {
            policy_id,
            actor: caller,
        }
        .publish(&env);

        Ok(policy)
    }

    /// Reactivates a paused policy. Revoked policies can never be reactivated.
    pub fn activate_policy(
        env: Env,
        policy_id: BytesN<32>,
        caller: Address,
    ) -> Result<SpendingPolicy, PolicyError> {
        let mut policy =
            storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)?;
        authorize_owner_or_admin(&env, &policy, &caller)?;

        match policy.status {
            PolicyStatus::Revoked => return Err(PolicyError::PolicyRevoked),
            PolicyStatus::Active => return Err(PolicyError::InvalidInput),
            PolicyStatus::Paused => {}
        }

        policy.status = PolicyStatus::Active;
        policy.updated_at = env.ledger().timestamp();
        storage::put_policy(&env, &policy);
        storage::extend_instance_ttl(&env);

        PolicyActivated {
            policy_id,
            actor: caller,
        }
        .publish(&env);

        Ok(policy)
    }

    /// Permanently revokes a policy. Irreversible; callable by owner or admin.
    pub fn revoke_policy(
        env: Env,
        policy_id: BytesN<32>,
        caller: Address,
    ) -> Result<SpendingPolicy, PolicyError> {
        let mut policy =
            storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)?;
        authorize_owner_or_admin(&env, &policy, &caller)?;

        if policy.status == PolicyStatus::Revoked {
            return Err(PolicyError::PolicyRevoked);
        }

        policy.status = PolicyStatus::Revoked;
        policy.updated_at = env.ledger().timestamp();
        storage::put_policy(&env, &policy);
        storage::extend_instance_ttl(&env);

        PolicyRevoked {
            policy_id,
            actor: caller,
        }
        .publish(&env);

        Ok(policy)
    }

    /// Pure read-only check verifying whether a spend would currently be permitted.
    pub fn check_policy(
        env: Env,
        policy_id: BytesN<32>,
        asset: Address,
        counterparty: Address,
        amount: i128,
    ) -> Result<bool, PolicyError> {
        let policy = storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)?;
        evaluate_policy(&env, &policy, &asset, &counterparty, amount)?;
        Ok(true)
    }

    /// Atomically authorizes and reserves spend under `policy_id` with replay protection (`request_id`).
    pub fn authorize_spend(
        env: Env,
        policy_id: BytesN<32>,
        request_id: BytesN<32>,
        caller: Address,
        asset: Address,
        counterparty: Address,
        amount: i128,
    ) -> Result<SpendReservation, PolicyError> {
        if is_zero_bytes32(&request_id) {
            return Err(PolicyError::InvalidInput);
        }
        if storage::has_reservation(&env, &request_id) {
            return Err(PolicyError::ReplayDetected);
        }

        let mut policy =
            storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)?;
        authorize_owner_or_spender(&env, &policy, &caller)?;
        evaluate_policy(&env, &policy, &asset, &counterparty, amount)?;

        policy.reserved_amount = policy
            .reserved_amount
            .checked_add(amount)
            .ok_or(PolicyError::ArithmeticOverflow)?;
        let now = env.ledger().timestamp();
        policy.updated_at = now;

        let reservation = SpendReservation {
            request_id: request_id.clone(),
            policy_id: policy_id.clone(),
            asset,
            counterparty: counterparty.clone(),
            amount,
            status: ReservationStatus::Reserved,
            created_at: now,
        };

        storage::put_policy(&env, &policy);
        storage::put_reservation(&env, &reservation);
        storage::extend_instance_ttl(&env);

        SpendAuthorized {
            policy_id,
            request_id,
            counterparty,
            amount,
            reserved_total: policy.reserved_amount,
        }
        .publish(&env);

        Ok(reservation)
    }

    /// Commits a previously reserved spend into permanent cumulative `spent_amount`.
    pub fn record_spend(
        env: Env,
        request_id: BytesN<32>,
        caller: Address,
    ) -> Result<SpendingPolicy, PolicyError> {
        let mut reservation =
            storage::get_reservation(&env, &request_id).ok_or(PolicyError::ReservationNotFound)?;
        if reservation.status != ReservationStatus::Reserved {
            return Err(PolicyError::ReservationAlreadyFinalized);
        }

        let mut policy =
            storage::get_policy(&env, &reservation.policy_id).ok_or(PolicyError::PolicyNotFound)?;
        authorize_owner_or_spender(&env, &policy, &caller)?;

        policy.reserved_amount = policy
            .reserved_amount
            .checked_sub(reservation.amount)
            .ok_or(PolicyError::ArithmeticOverflow)?;
        policy.spent_amount = policy
            .spent_amount
            .checked_add(reservation.amount)
            .ok_or(PolicyError::ArithmeticOverflow)?;
        policy.updated_at = env.ledger().timestamp();

        reservation.status = ReservationStatus::Committed;

        storage::put_policy(&env, &policy);
        storage::put_reservation(&env, &reservation);
        storage::extend_instance_ttl(&env);

        SpendRecorded {
            policy_id: policy.policy_id.clone(),
            request_id,
            amount: reservation.amount,
            spent_total: policy.spent_amount,
        }
        .publish(&env);

        Ok(policy)
    }

    /// Releases a previously reserved spend after a failed or cancelled operation,
    /// freeing quota while preserving `request_id` replay protection.
    pub fn release_reservation(
        env: Env,
        request_id: BytesN<32>,
        caller: Address,
    ) -> Result<SpendingPolicy, PolicyError> {
        let mut reservation =
            storage::get_reservation(&env, &request_id).ok_or(PolicyError::ReservationNotFound)?;
        if reservation.status != ReservationStatus::Reserved {
            return Err(PolicyError::ReservationAlreadyFinalized);
        }

        let mut policy =
            storage::get_policy(&env, &reservation.policy_id).ok_or(PolicyError::PolicyNotFound)?;
        authorize_owner_or_spender(&env, &policy, &caller)?;

        policy.reserved_amount = policy
            .reserved_amount
            .checked_sub(reservation.amount)
            .ok_or(PolicyError::ArithmeticOverflow)?;
        policy.updated_at = env.ledger().timestamp();

        reservation.status = ReservationStatus::Released;

        storage::put_policy(&env, &policy);
        storage::put_reservation(&env, &reservation);
        storage::extend_instance_ttl(&env);

        ReservationReleased {
            policy_id: policy.policy_id.clone(),
            request_id,
            amount: reservation.amount,
            reserved_total: policy.reserved_amount,
        }
        .publish(&env);

        Ok(policy)
    }

    pub fn get_policy(env: Env, policy_id: BytesN<32>) -> Result<SpendingPolicy, PolicyError> {
        storage::get_policy(&env, &policy_id).ok_or(PolicyError::PolicyNotFound)
    }

    pub fn get_reservation(
        env: Env,
        request_id: BytesN<32>,
    ) -> Result<SpendReservation, PolicyError> {
        storage::get_reservation(&env, &request_id).ok_or(PolicyError::ReservationNotFound)
    }
}

#[cfg(test)]
mod invariants;
#[cfg(test)]
mod tests;
