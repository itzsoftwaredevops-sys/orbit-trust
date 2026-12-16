use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Address, BytesN, Env, String};

use crate::errors::RegistryError;
use crate::types::{AgentStatus, MAX_METADATA_URI_LEN};
use crate::{AgentRegistry, AgentRegistryClient};

fn bytes32(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

fn setup() -> (Env, AgentRegistryClient<'static>, Address) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(AgentRegistry, ());
    let client = AgentRegistryClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    client.initialize(&admin);
    (env, client, admin)
}

#[test]
fn test_version_and_initialize_once() {
    let (env, client, admin) = setup();
    assert_eq!(client.version(), 1);
    assert_eq!(client.get_admin(), admin);
    assert_eq!(client.get_agent_count(), 0);

    let other = Address::generate(&env);
    let err = client.try_initialize(&other).unwrap_err().unwrap();
    assert_eq!(err, RegistryError::AlreadyInitialized);
}

#[test]
fn test_register_get_and_verify_agent() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let agent_id = bytes32(&env, 1);
    let key = bytes32(&env, 2);
    let meta_hash = bytes32(&env, 3);
    let uri = String::from_str(&env, "https://orbit-trust.io/agents/buyer-1.json");

    let record = client.register_agent(&agent_id, &owner, &key, &uri, &meta_hash);
    assert_eq!(record.agent_id, agent_id);
    assert_eq!(record.owner, owner);
    assert_eq!(record.key_commitment, key);
    assert_eq!(record.key_version, 1);
    assert_eq!(record.status, AgentStatus::Active);
    assert_eq!(client.get_agent_count(), 1);

    let fetched = client.get_agent(&agent_id);
    assert_eq!(fetched, record);

    assert!(client.verify_agent(&agent_id, &owner, &key));
    assert!(client.is_agent_active(&agent_id));
    assert!(!client.verify_agent(&agent_id, &Address::generate(&env), &key));
    assert!(!client.verify_agent(&agent_id, &owner, &bytes32(&env, 9)));
}

#[test]
fn test_duplicate_registration_rejected() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let agent_id = bytes32(&env, 10);
    let key = bytes32(&env, 11);
    let meta_hash = bytes32(&env, 12);
    let uri = String::from_str(&env, "ipfs://agent-10");

    client.register_agent(&agent_id, &owner, &key, &uri, &meta_hash);
    let err = client
        .try_register_agent(&agent_id, &owner, &key, &uri, &meta_hash)
        .unwrap_err()
        .unwrap();
    assert_eq!(err, RegistryError::AgentAlreadyExists);
    assert_eq!(client.get_agent_count(), 1);
}

#[test]
fn test_invalid_inputs_and_boundaries() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let zero = bytes32(&env, 0);
    let valid = bytes32(&env, 1);
    let uri = String::from_str(&env, "ipfs://valid");
    let empty_uri = String::from_str(&env, "");

    // Zero agent ID
    assert_eq!(
        client
            .try_register_agent(&zero, &owner, &valid, &uri, &valid)
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidInput
    );
    // Zero key commitment
    assert_eq!(
        client
            .try_register_agent(&valid, &owner, &zero, &uri, &valid)
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidKeyCommitment
    );
    // Empty metadata URI
    assert_eq!(
        client
            .try_register_agent(&valid, &owner, &valid, &empty_uri, &valid)
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidInput
    );
    // Zero metadata hash
    assert_eq!(
        client
            .try_register_agent(&valid, &owner, &valid, &uri, &zero)
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidInput
    );
    // Oversized metadata URI (MAX_METADATA_URI_LEN + 1 = 257 bytes)
    let too_long_bytes = [b'a'; (MAX_METADATA_URI_LEN as usize) + 1];
    let too_long = String::from_bytes(&env, &too_long_bytes);
    assert_eq!(
        client
            .try_register_agent(&valid, &owner, &valid, &too_long, &valid)
            .unwrap_err()
            .unwrap(),
        RegistryError::MetadataUriTooLong
    );
    // Exact boundary (256 bytes) succeeds
    let exact_bytes = [b'a'; MAX_METADATA_URI_LEN as usize];
    let exact_uri = String::from_bytes(&env, &exact_bytes);
    let rec = client.register_agent(&valid, &owner, &valid, &exact_uri, &valid);
    assert_eq!(rec.metadata_uri.len(), MAX_METADATA_URI_LEN);
}

#[test]
fn test_update_and_key_rotation_lifecycle() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let agent_id = bytes32(&env, 20);
    let key1 = bytes32(&env, 21);
    let key2 = bytes32(&env, 22);
    let hash1 = bytes32(&env, 23);
    let hash2 = bytes32(&env, 24);
    let uri1 = String::from_str(&env, "ipfs://v1");
    let uri2 = String::from_str(&env, "ipfs://v2");

    client.register_agent(&agent_id, &owner, &key1, &uri1, &hash1);

    let updated = client.update_agent(&agent_id, &uri2, &hash2);
    assert_eq!(updated.metadata_uri, uri2);
    assert_eq!(updated.metadata_hash, hash2);

    // Rotating to identical or zero key must fail
    assert_eq!(
        client
            .try_rotate_agent_key(&agent_id, &key1)
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidKeyCommitment
    );
    assert_eq!(
        client
            .try_rotate_agent_key(&agent_id, &bytes32(&env, 0))
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidKeyCommitment
    );

    // Valid rotation invalidates old key commitment immediately
    let rotated = client.rotate_agent_key(&agent_id, &key2);
    assert_eq!(rotated.key_commitment, key2);
    assert_eq!(rotated.key_version, 2);
    assert!(!client.verify_agent(&agent_id, &owner, &key1));
    assert!(client.verify_agent(&agent_id, &owner, &key2));
}

#[test]
fn test_ownership_transfer_and_restrictions() {
    let (env, client, _admin) = setup();
    let owner1 = Address::generate(&env);
    let owner2 = Address::generate(&env);
    let agent_id = bytes32(&env, 30);
    let key = bytes32(&env, 31);
    let hash = bytes32(&env, 32);
    let uri = String::from_str(&env, "ipfs://owner-test");

    client.register_agent(&agent_id, &owner1, &key, &uri, &hash);

    // Self-transfer rejected
    assert_eq!(
        client
            .try_transfer_ownership(&agent_id, &owner1)
            .unwrap_err()
            .unwrap(),
        RegistryError::InvalidInput
    );

    let transferred = client.transfer_ownership(&agent_id, &owner2);
    assert_eq!(transferred.owner, owner2);
    assert!(!client.verify_agent(&agent_id, &owner1, &key));
    assert!(client.verify_agent(&agent_id, &owner2, &key));
}

#[test]
fn test_suspend_reactivate_and_permanent_revocation() {
    let (env, client, admin) = setup();
    let owner = Address::generate(&env);
    let stranger = Address::generate(&env);
    let agent_id = bytes32(&env, 40);
    let key = bytes32(&env, 41);
    let hash = bytes32(&env, 42);
    let uri = String::from_str(&env, "ipfs://lifecycle");

    client.register_agent(&agent_id, &owner, &key, &uri, &hash);

    // Stranger cannot suspend
    assert_eq!(
        client
            .try_suspend_agent(&agent_id, &stranger)
            .unwrap_err()
            .unwrap(),
        RegistryError::Unauthorized
    );

    // Admin can suspend
    let suspended = client.suspend_agent(&agent_id, &admin);
    assert_eq!(suspended.status, AgentStatus::Suspended);
    assert!(!client.verify_agent(&agent_id, &owner, &key));
    assert!(!client.is_agent_active(&agent_id));

    // Suspended agent cannot update metadata or rotate key
    assert_eq!(
        client
            .try_update_agent(&agent_id, &uri, &hash)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentNotActive
    );
    assert_eq!(
        client
            .try_rotate_agent_key(&agent_id, &bytes32(&env, 49))
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentNotActive
    );

    // Owner can reactivate suspended agent
    let active = client.reactivate_agent(&agent_id, &owner);
    assert_eq!(active.status, AgentStatus::Active);
    assert!(client.verify_agent(&agent_id, &owner, &key));

    // Reactivating already active agent fails
    assert_eq!(
        client
            .try_reactivate_agent(&agent_id, &owner)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentNotSuspended
    );

    // Stranger cannot revoke
    assert_eq!(
        client
            .try_revoke_agent(&agent_id, &stranger)
            .unwrap_err()
            .unwrap(),
        RegistryError::Unauthorized
    );

    // Owner revokes permanently
    let revoked = client.revoke_agent(&agent_id, &owner);
    assert_eq!(revoked.status, AgentStatus::Revoked);
    assert!(!client.verify_agent(&agent_id, &owner, &key));
    assert!(!client.is_agent_active(&agent_id));

    // Revoked agent can NEVER be reactivated, updated, rotated, transferred, or re-revoked
    assert_eq!(
        client
            .try_reactivate_agent(&agent_id, &owner)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentRevoked
    );
    assert_eq!(
        client
            .try_reactivate_agent(&agent_id, &admin)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentRevoked
    );
    assert_eq!(
        client
            .try_update_agent(&agent_id, &uri, &hash)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentRevoked
    );
    assert_eq!(
        client
            .try_rotate_agent_key(&agent_id, &bytes32(&env, 50))
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentRevoked
    );
    assert_eq!(
        client
            .try_transfer_ownership(&agent_id, &stranger)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentRevoked
    );
    assert_eq!(
        client
            .try_revoke_agent(&agent_id, &owner)
            .unwrap_err()
            .unwrap(),
        RegistryError::AgentRevoked
    );
}

#[test]
#[should_panic]
fn test_unauthorized_registration_without_owner_auth_panics() {
    let env = Env::default();
    // Do NOT call env.mock_all_auths() — require_auth() must enforce owner signature
    let contract_id = env.register(AgentRegistry, ());
    let client = AgentRegistryClient::new(&env, &contract_id);
    let victim_owner = Address::generate(&env);
    let agent_id = bytes32(&env, 99);
    let key = bytes32(&env, 98);
    let hash = bytes32(&env, 97);
    let uri = String::from_str(&env, "ipfs://hijack");

    client.register_agent(&agent_id, &victim_owner, &key, &uri, &hash);
}
