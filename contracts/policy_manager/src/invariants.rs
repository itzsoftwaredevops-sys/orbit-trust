use soroban_sdk::testutils::{Address as _, Ledger as _};
use soroban_sdk::{Address, BytesN, Env, Vec};

use crate::errors::PolicyError;
use crate::{PolicyManager, PolicyManagerClient};

fn bytes32(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

#[test]
fn invariant_quota_never_exceeded_across_mixed_reserve_commit_release_sequence() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let contract_id = env.register(PolicyManager, ());
    let client = PolicyManagerClient::new(&env, &contract_id);
    let owner = Address::generate(&env);
    let asset = Address::generate(&env);
    let cp = Address::generate(&env);
    let policy_id = bytes32(&env, 70);
    let max_cumulative: i128 = 1_000;

    client.create_policy(
        &policy_id,
        &bytes32(&env, 71),
        &owner,
        &asset,
        &300,
        &max_cumulative,
        &Vec::new(&env),
        &1_000,
        &10_000,
    );

    // Execute 6 sequential attempts of 250; release attempt #2; commit others until exhausted
    let mut succeeded = 0u32;
    for i in 1u8..=6u8 {
        let req = bytes32(&env, 100 + i);
        let res = client.try_authorize_spend(&policy_id, &req, &owner, &asset, &cp, &250);
        if res.is_ok() {
            succeeded += 1;
            if i == 2 {
                client.release_reservation(&req, &owner);
            } else {
                client.record_spend(&req, &owner);
            }
        }
        let p = client.get_policy(&policy_id);
        assert!(p.spent_amount + p.reserved_amount <= max_cumulative);
        assert!(p.spent_amount >= 0 && p.reserved_amount >= 0);
    }

    // 4 commits (4 * 250 = 1000) + 1 released (250) = 5 total authorized, 6th rejected
    assert_eq!(succeeded, 5);
    let final_p = client.get_policy(&policy_id);
    assert_eq!(final_p.spent_amount, max_cumulative);
    assert_eq!(final_p.reserved_amount, 0);
}

#[test]
fn invariant_revoked_policy_blocks_even_authorized_spender_contract() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let contract_id = env.register(PolicyManager, ());
    let client = PolicyManagerClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    let owner = Address::generate(&env);
    let escrow_spender = Address::generate(&env);
    let asset = Address::generate(&env);
    let cp = Address::generate(&env);

    client.initialize(&admin);
    client.set_authorized_spender(&escrow_spender, &true);

    let policy_id = bytes32(&env, 80);
    client.create_policy(
        &policy_id,
        &bytes32(&env, 81),
        &owner,
        &asset,
        &500,
        &1_000,
        &Vec::new(&env),
        &1_000,
        &10_000,
    );

    client.revoke_policy(&policy_id, &owner);

    assert_eq!(
        client
            .try_authorize_spend(
                &policy_id,
                &bytes32(&env, 82),
                &escrow_spender,
                &asset,
                &cp,
                &100
            )
            .unwrap_err()
            .unwrap(),
        PolicyError::PolicyRevoked
    );
}

#[test]
#[should_panic]
fn invariant_unauthenticated_create_policy_panics() {
    let env = Env::default();
    // No mock_all_auths()
    env.ledger().set_timestamp(1_000);
    let contract_id = env.register(PolicyManager, ());
    let client = PolicyManagerClient::new(&env, &contract_id);

    client.create_policy(
        &bytes32(&env, 90),
        &bytes32(&env, 91),
        &Address::generate(&env),
        &Address::generate(&env),
        &100,
        &500,
        &Vec::new(&env),
        &1_000,
        &5_000,
    );
}
