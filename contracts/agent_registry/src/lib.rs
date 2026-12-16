#![no_std]

pub mod errors;
pub mod events;
pub mod storage;
pub mod types;

use soroban_sdk::{contract, contractimpl, Address, BytesN, Env, String};

use crate::errors::RegistryError;
use crate::events::{
    AgentKeyRotated, AgentReactivated, AgentRegistered, AgentRevoked, AgentSuspended, AgentUpdated,
    OwnershipTransferred,
};
use crate::types::{AgentRecord, AgentStatus, MAX_METADATA_URI_LEN};

fn is_zero_bytes32(value: &BytesN<32>) -> bool {
    value.to_array().iter().all(|b| *b == 0)
}

fn validate_metadata(uri: &String, hash: &BytesN<32>) -> Result<(), RegistryError> {
    let len = uri.len();
    if len == 0 {
        return Err(RegistryError::InvalidInput);
    }
    if len > MAX_METADATA_URI_LEN {
        return Err(RegistryError::MetadataUriTooLong);
    }
    if is_zero_bytes32(hash) {
        return Err(RegistryError::InvalidInput);
    }
    Ok(())
}

fn authorize_owner_or_admin(
    env: &Env,
    record: &AgentRecord,
    caller: &Address,
) -> Result<(), RegistryError> {
    caller.require_auth();
    if *caller == record.owner {
        return Ok(());
    }
    if let Some(admin) = storage::get_admin(env) {
        if *caller == admin {
            return Ok(());
        }
    }
    Err(RegistryError::Unauthorized)
}

#[contract]
pub struct AgentRegistry;

#[contractimpl]
impl AgentRegistry {
    pub fn version(_env: Env) -> u32 {
        1
    }

    /// Initializes the protocol administrator address once.
    pub fn initialize(env: Env, admin: Address) -> Result<(), RegistryError> {
        if storage::has_admin(&env) {
            return Err(RegistryError::AlreadyInitialized);
        }
        admin.require_auth();
        storage::set_admin(&env, &admin);
        storage::set_agent_count(&env, 0);
        Ok(())
    }

    /// Returns the configured protocol administrator, if initialized.
    pub fn get_admin(env: Env) -> Result<Address, RegistryError> {
        storage::get_admin(&env).ok_or(RegistryError::NotInitialized)
    }

    /// Returns the total number of registered agents.
    pub fn get_agent_count(env: Env) -> u64 {
        storage::get_agent_count(&env)
    }

    /// Registers a new unique autonomous agent under `owner`.
    pub fn register_agent(
        env: Env,
        agent_id: BytesN<32>,
        owner: Address,
        key_commitment: BytesN<32>,
        metadata_uri: String,
        metadata_hash: BytesN<32>,
    ) -> Result<AgentRecord, RegistryError> {
        owner.require_auth();

        if is_zero_bytes32(&agent_id) {
            return Err(RegistryError::InvalidInput);
        }
        if is_zero_bytes32(&key_commitment) {
            return Err(RegistryError::InvalidKeyCommitment);
        }
        validate_metadata(&metadata_uri, &metadata_hash)?;

        if storage::has_agent(&env, &agent_id) {
            return Err(RegistryError::AgentAlreadyExists);
        }

        let now = env.ledger().timestamp();
        let ledger = env.ledger().sequence();

        let record = AgentRecord {
            agent_id: agent_id.clone(),
            owner: owner.clone(),
            key_commitment: key_commitment.clone(),
            key_version: 1,
            metadata_uri,
            metadata_hash: metadata_hash.clone(),
            status: AgentStatus::Active,
            registration_ledger: ledger,
            created_at: now,
            updated_at: now,
        };

        let next_count = storage::get_agent_count(&env)
            .checked_add(1)
            .ok_or(RegistryError::ArithmeticOverflow)?;
        storage::set_agent_count(&env, next_count);
        storage::put_agent(&env, &record);

        AgentRegistered {
            agent_id,
            owner,
            key_commitment,
            metadata_hash,
            registration_ledger: ledger,
        }
        .publish(&env);

        Ok(record)
    }

    /// Updates metadata URI and commitment hash for an active agent. Owner only.
    pub fn update_agent(
        env: Env,
        agent_id: BytesN<32>,
        metadata_uri: String,
        metadata_hash: BytesN<32>,
    ) -> Result<AgentRecord, RegistryError> {
        let mut record = storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)?;
        record.owner.require_auth();

        match record.status {
            AgentStatus::Revoked => return Err(RegistryError::AgentRevoked),
            AgentStatus::Suspended => return Err(RegistryError::AgentNotActive),
            AgentStatus::Active => {}
        }

        validate_metadata(&metadata_uri, &metadata_hash)?;

        record.metadata_uri = metadata_uri.clone();
        record.metadata_hash = metadata_hash.clone();
        record.updated_at = env.ledger().timestamp();

        storage::put_agent(&env, &record);
        storage::extend_instance_ttl(&env);

        AgentUpdated {
            agent_id,
            owner: record.owner.clone(),
            metadata_uri,
            metadata_hash,
        }
        .publish(&env);

        Ok(record)
    }

    /// Transfers ownership of a non-revoked agent to `new_owner`. Current owner only.
    pub fn transfer_ownership(
        env: Env,
        agent_id: BytesN<32>,
        new_owner: Address,
    ) -> Result<AgentRecord, RegistryError> {
        let mut record = storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)?;
        record.owner.require_auth();

        if record.status == AgentStatus::Revoked {
            return Err(RegistryError::AgentRevoked);
        }
        if new_owner == record.owner {
            return Err(RegistryError::InvalidInput);
        }

        let previous_owner = record.owner.clone();
        record.owner = new_owner.clone();
        record.updated_at = env.ledger().timestamp();

        storage::put_agent(&env, &record);
        storage::extend_instance_ttl(&env);

        OwnershipTransferred {
            agent_id,
            previous_owner,
            new_owner,
        }
        .publish(&env);

        Ok(record)
    }

    /// Suspends an active agent. Callable by the agent owner or protocol admin.
    pub fn suspend_agent(
        env: Env,
        agent_id: BytesN<32>,
        caller: Address,
    ) -> Result<AgentRecord, RegistryError> {
        let mut record = storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)?;
        authorize_owner_or_admin(&env, &record, &caller)?;

        match record.status {
            AgentStatus::Revoked => return Err(RegistryError::AgentRevoked),
            AgentStatus::Suspended => return Err(RegistryError::AgentNotActive),
            AgentStatus::Active => {}
        }

        record.status = AgentStatus::Suspended;
        record.updated_at = env.ledger().timestamp();

        storage::put_agent(&env, &record);
        storage::extend_instance_ttl(&env);

        AgentSuspended {
            agent_id,
            actor: caller,
        }
        .publish(&env);

        Ok(record)
    }

    /// Reactivates a suspended agent. Revoked agents can never be reactivated.
    pub fn reactivate_agent(
        env: Env,
        agent_id: BytesN<32>,
        caller: Address,
    ) -> Result<AgentRecord, RegistryError> {
        let mut record = storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)?;
        authorize_owner_or_admin(&env, &record, &caller)?;

        match record.status {
            AgentStatus::Revoked => return Err(RegistryError::AgentRevoked),
            AgentStatus::Active => return Err(RegistryError::AgentNotSuspended),
            AgentStatus::Suspended => {}
        }

        record.status = AgentStatus::Active;
        record.updated_at = env.ledger().timestamp();

        storage::put_agent(&env, &record);
        storage::extend_instance_ttl(&env);

        AgentReactivated {
            agent_id,
            actor: caller,
        }
        .publish(&env);

        Ok(record)
    }

    /// Permanently revokes an agent. Irreversible; callable by owner or protocol admin.
    pub fn revoke_agent(
        env: Env,
        agent_id: BytesN<32>,
        caller: Address,
    ) -> Result<AgentRecord, RegistryError> {
        let mut record = storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)?;
        authorize_owner_or_admin(&env, &record, &caller)?;

        if record.status == AgentStatus::Revoked {
            return Err(RegistryError::AgentRevoked);
        }

        record.status = AgentStatus::Revoked;
        record.updated_at = env.ledger().timestamp();

        storage::put_agent(&env, &record);
        storage::extend_instance_ttl(&env);

        AgentRevoked {
            agent_id,
            actor: caller,
        }
        .publish(&env);

        Ok(record)
    }

    /// Rotates the active signing-key commitment for an active agent. Owner only.
    pub fn rotate_agent_key(
        env: Env,
        agent_id: BytesN<32>,
        new_key_commitment: BytesN<32>,
    ) -> Result<AgentRecord, RegistryError> {
        let mut record = storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)?;
        record.owner.require_auth();

        match record.status {
            AgentStatus::Revoked => return Err(RegistryError::AgentRevoked),
            AgentStatus::Suspended => return Err(RegistryError::AgentNotActive),
            AgentStatus::Active => {}
        }

        if is_zero_bytes32(&new_key_commitment) || new_key_commitment == record.key_commitment {
            return Err(RegistryError::InvalidKeyCommitment);
        }

        let previous_key_commitment = record.key_commitment.clone();
        record.key_commitment = new_key_commitment.clone();
        record.key_version = record
            .key_version
            .checked_add(1)
            .ok_or(RegistryError::ArithmeticOverflow)?;
        record.updated_at = env.ledger().timestamp();

        storage::put_agent(&env, &record);
        storage::extend_instance_ttl(&env);

        AgentKeyRotated {
            agent_id,
            owner: record.owner.clone(),
            previous_key_commitment,
            new_key_commitment,
            key_version: record.key_version,
        }
        .publish(&env);

        Ok(record)
    }

    /// Retrieves full agent record by unique identifier.
    pub fn get_agent(env: Env, agent_id: BytesN<32>) -> Result<AgentRecord, RegistryError> {
        storage::get_agent(&env, &agent_id).ok_or(RegistryError::AgentNotFound)
    }

    /// Verifies that an agent exists, is Active, belongs to `expected_owner`,
    /// and matches `expected_key_commitment`.
    pub fn verify_agent(
        env: Env,
        agent_id: BytesN<32>,
        expected_owner: Address,
        expected_key_commitment: BytesN<32>,
    ) -> bool {
        match storage::get_agent(&env, &agent_id) {
            Some(record) => {
                record.status == AgentStatus::Active
                    && record.owner == expected_owner
                    && record.key_commitment == expected_key_commitment
            }
            None => false,
        }
    }

    /// Lightweight cross-contract helper checking whether an agent exists and is Active.
    pub fn is_agent_active(env: Env, agent_id: BytesN<32>) -> bool {
        matches!(
            storage::get_agent(&env, &agent_id),
            Some(record) if record.status == AgentStatus::Active
        )
    }
}

#[cfg(test)]
mod tests;
