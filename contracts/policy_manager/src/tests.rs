use soroban_sdk::testutils::{Address as _, Ledger as _};
use soroban_sdk::{Address, BytesN, Env, Vec};

use crate::errors::PolicyError;
use crate::types::{PolicyStatus, ReservationStatus};
use crate::{PolicyManager, PolicyManagerClient};

fn bytes32(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

fn setup() -> (Env, PolicyManagerClient<'static>, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);
    let contract_id = env.register(PolicyManager, ());
    let client = PolicyManagerClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    client.initialize(&admin);
    (env, client, admin)
}

#[test]
fn test_create_check_authorize_and_record_spend() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let asset = Address::generate(&env);
    let provider = Address::generate(&env);
    let policy_id = bytes32(&env, 1);
    let agent_id = bytes32(&env, 2);

    let mut counterparties = Vec::new(&env);
    counterparties.push_back(provider.clone());

    let policy = client.create_policy(
        &policy_id,
        &agent_id,
        &owner,
        &asset,
        &500,
        &1_200,
        &counterparties,
        &1_000,
        &5_000,
    );
    assert_eq!(policy.status, PolicyStatus::Active);
    assert_eq!(policy.spent_amount, 0);
    assert_eq!(policy.reserved_amount, 0);

    assert!(client.check_policy(&policy_id, &asset, &provider, &500));

    // Reserve 500
    let req1 = bytes32(&env, 11);
    let res1 = client.authorize_spend(&policy_id, &req1, &owner, &asset, &provider, &500);
    assert_eq!(res1.status, ReservationStatus::Reserved);
    assert_eq!(client.get_policy(&policy_id).reserved_amount, 500);

    // Commit 500
    let updated = client.record_spend(&req1, &owner);
    assert_eq!(updated.spent_amount, 500);
    assert_eq!(updated.reserved_amount, 0);
    assert_eq!(
        client.get_reservation(&req1).status,
        ReservationStatus::Committed
    );

    // Reserve 500 more (total 1000 <= 1200)
    let req2 = bytes32(&env, 12);
    client.authorize_spend(&policy_id, &req2, &owner, &asset, &provider, &500);

    // Concurrent third reservation of 300 must fail (500 spent + 500 reserved + 300 = 1300 > 1200)
    let req3 = bytes32(&env, 13);
    assert_eq!(
        client
            .try_authorize_spend(&policy_id, &req3, &owner, &asset, &provider, &300)
            .unwrap_err()
            .unwrap(),
        PolicyError::ExceedsCumulativeLimit
    );

    // Exact remaining 200 succeeds (500 + 500 + 200 = 1200)
    let req4 = bytes32(&env, 14);
    client.authorize_spend(&policy_id, &req4, &owner, &asset, &provider, &200);
    let p = client.get_policy(&policy_id);
    assert_eq!(p.spent_amount + p.reserved_amount, 1_200);
}

#[test]
fn test_per_tx_asset_and_counterparty_restrictions() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let allowed_asset = Address::generate(&env);
    let wrong_asset = Address::generate(&env);
    let allowed_cp = Address::generate(&env);
    let wrong_cp = Address::generate(&env);
    let policy_id = bytes32(&env, 20);

    let mut counterparties = Vec::new(&env);
    counterparties.push_back(allowed_cp.clone());

    client.create_policy(
        &policy_id,
        &bytes32(&env, 21),
        &owner,
        &allowed_asset,
        &100,
        &1_000,
        &counterparties,
        &1_000,
        &5_000,
    );

    assert_eq!(
        client
            .try_check_policy(&policy_id, &wrong_asset, &allowed_cp, &50)
            .unwrap_err()
            .unwrap(),
        PolicyError::AssetNotAllowed
    );
    assert_eq!(
        client
            .try_check_policy(&policy_id, &allowed_asset, &wrong_cp, &50)
            .unwrap_err()
            .unwrap(),
        PolicyError::CounterpartyNotAllowed
    );
    assert_eq!(
        client
            .try_check_policy(&policy_id, &allowed_asset, &allowed_cp, &101)
            .unwrap_err()
            .unwrap(),
        PolicyError::ExceedsPerTxLimit
    );
    assert_eq!(
        client
            .try_check_policy(&policy_id, &allowed_asset, &allowed_cp, &0)
            .unwrap_err()
            .unwrap(),
        PolicyError::InvalidAmount
    );
}

#[test]
fn test_activation_window_and_expiry_enforcement() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let asset = Address::generate(&env);
    let cp = Address::generate(&env);
    let policy_id = bytes32(&env, 30);

    client.create_policy(
        &policy_id,
        &bytes32(&env, 31),
        &owner,
        &asset,
        &100,
        &500,
        &Vec::new(&env),
        &2_000, // activates in future
        &3_000,
    );

    // Before valid_from
    assert_eq!(
        client
            .try_check_policy(&policy_id, &asset, &cp, &50)
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyNotYetActive
    );

    // Within window
    env.ledger().set_timestamp(2_500);
    assert!(client.check_policy(&policy_id, &asset, &cp, &50));

    // At exact expiry timestamp -> expired
    env.ledger().set_timestamp(3_000);
    assert_eq!(
        client
            .try_check_policy(&policy_id, &asset, &cp, &50)
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyExpired
    );
}

#[test]
fn test_replay_protection_and_reservation_release() {
    let (env, client, _admin) = setup();
    let owner = Address::generate(&env);
    let asset = Address::generate(&env);
    let cp = Address::generate(&env);
    let policy_id = bytes32(&env, 40);
    let req1 = bytes32(&env, 41);

    client.create_policy(
        &policy_id,
        &bytes32(&env, 42),
        &owner,
        &asset,
        &500,
        &500,
        &Vec::new(&env),
        &1_000,
        &5_000,
    );

    client.authorize_spend(&policy_id, &req1, &owner, &asset, &cp, &500);

    // Replaying same request_id is rejected
    assert_eq!(
        client
            .try_authorize_spend(&policy_id, &req1, &owner, &asset, &cp, &100)
            .unwrap_err()
            .unwrap(),
        PolicyError::ReplayDetected
    );

    // Release reservation (e.g. failed/cancelled escrow) restores quota
    let after_release = client.release_reservation(&req1, &owner);
    assert_eq!(after_release.reserved_amount, 0);
    assert_eq!(after_release.spent_amount, 0);
    assert_eq!(
        client.get_reservation(&req1).status,
        ReservationStatus::Released
    );

    // Released request_id STILL cannot be replayed or double-released or committed
    assert_eq!(
        client
            .try_authorize_spend(&policy_id, &req1, &owner, &asset, &cp, &100)
            .unwrap_err()
            .unwrap(),
        PolicyError::ReplayDetected
    );
    assert_eq!(
        client
            .try_release_reservation(&req1, &owner)
            .unwrap_err()
            .unwrap(),
        PolicyError::ReservationAlreadyFinalized
    );
    assert_eq!(
        client.try_record_spend(&req1, &owner).unwrap_err().unwrap(),
        PolicyError::ReservationAlreadyFinalized
    );

    // Fresh request_id can now use the freed 500 quota
    let req2 = bytes32(&env, 43);
    client.authorize_spend(&policy_id, &req2, &owner, &asset, &cp, &500);
    assert_eq!(client.get_policy(&policy_id).reserved_amount, 500);
}

#[test]
fn test_pause_revoke_and_unauthorized_access() {
    let (env, client, admin) = setup();
    let owner = Address::generate(&env);
    let stranger = Address::generate(&env);
    let escrow_contract = Address::generate(&env);
    let asset = Address::generate(&env);
    let cp = Address::generate(&env);
    let policy_id = bytes32(&env, 50);

    client.set_authorized_spender(&escrow_contract, &true);

    client.create_policy(
        &policy_id,
        &bytes32(&env, 51),
        &owner,
        &asset,
        &200,
        &1_000,
        &Vec::new(&env),
        &1_000,
        &5_000,
    );

    // Stranger cannot authorize spend or pause or revoke
    assert_eq!(
        client
            .try_authorize_spend(&policy_id, &bytes32(&env, 52), &stranger, &asset, &cp, &100)
            .unwrap_err()
            .unwrap(),
        PolicyError::Unauthorized
    );
    assert_eq!(
        client
            .try_pause_policy(&policy_id, &stranger)
            .unwrap_err()
            .unwrap(),
        PolicyError::Unauthorized
    );

    // Authorized escrow contract CAN reserve spend
    client.authorize_spend(
        &policy_id,
        &bytes32(&env, 53),
        &escrow_contract,
        &asset,
        &cp,
        &200,
    );

    // Cannot update max_cumulative below reserved_amount (200)
    assert_eq!(
        client
            .try_update_policy(&policy_id, &100, &150, &Vec::new(&env), &6_000)
            .unwrap_err()
            .unwrap(),
        PolicyError::InvalidLimits
    );

    // Admin pauses -> spend blocked -> Owner reactivates -> spend allowed
    client.pause_policy(&policy_id, &admin);
    assert_eq!(
        client
            .try_check_policy(&policy_id, &asset, &cp, &100)
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyInactive
    );
    client.activate_policy(&policy_id, &owner);
    assert!(client.check_policy(&policy_id, &asset, &cp, &100));

    // Revoke is permanent
    client.revoke_policy(&policy_id, &owner);
    assert_eq!(
        client
            .try_check_policy(&policy_id, &asset, &cp, &100)
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyRevoked
    );
    assert_eq!(
        client
            .try_activate_policy(&policy_id, &owner)
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyRevoked
    );
    assert_eq!(
        client
            .try_update_policy(&policy_id, &200, &2_000, &Vec::new(&env), &7_000)
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyRevoked
    );
}
