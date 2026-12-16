use soroban_sdk::testutils::{Address as _, Ledger as _};
use soroban_sdk::{token, Address, BytesN, Env};

use crate::errors::EscrowError;
use crate::types::EscrowState;
use crate::{TrustEscrow, TrustEscrowClient};

fn bytes32(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

#[test]
fn invariant_invalid_transitions_never_mutate_state() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let escrow_id = env.register(TrustEscrow, ());
    let client = TrustEscrowClient::new(&env, &escrow_id);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let token_id = sac.address();

    let buyer = Address::generate(&env);
    let provider = Address::generate(&env);
    let arbitrator = Address::generate(&env);
    token::StellarAssetClient::new(&env, &token_id).mint(&buyer, &5_000);

    let id = bytes32(&env, 61);
    client.create_agreement(
        &id,
        &bytes32(&env, 1),
        &bytes32(&env, 2),
        &buyer,
        &provider,
        &arbitrator,
        &token_id,
        &1_000,
        &bytes32(&env, 3),
        &bytes32(&env, 4),
        &5_000,
    );

    // Snapshot before invalid calls in Created state
    let before = client.get_agreement(&id);
    assert!(client.try_start_execution(&id).is_err());
    assert!(client.try_submit_evidence(&id, &bytes32(&env, 9)).is_err());
    assert!(client.try_approve_delivery(&id, &buyer).is_err());
    assert!(client.try_release_payment(&id, &provider).is_err());
    assert!(client.try_request_refund(&id).is_err());
    assert!(client
        .try_raise_dispute(&id, &buyer, &bytes32(&env, 8))
        .is_err());
    assert!(client.try_resolve_dispute(&id, &500, &500).is_err());
    assert_eq!(client.get_agreement(&id), before);
}

#[test]
fn invariant_token_conservation_and_no_over_release_across_outcomes() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let escrow_id = env.register(TrustEscrow, ());
    let client = TrustEscrowClient::new(&env, &escrow_id);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let token_id = sac.address();
    let tok = token::Client::new(&env, &token_id);

    let buyer = Address::generate(&env);
    let provider = Address::generate(&env);
    let arbitrator = Address::generate(&env);
    let initial_supply: i128 = 10_000;
    token::StellarAssetClient::new(&env, &token_id).mint(&buyer, &initial_supply);

    // Agreement A: Full settlement (3_000)
    let id_a = bytes32(&env, 71);
    client.create_agreement(
        &id_a,
        &bytes32(&env, 1),
        &bytes32(&env, 2),
        &buyer,
        &provider,
        &arbitrator,
        &token_id,
        &3_000,
        &bytes32(&env, 3),
        &bytes32(&env, 4),
        &5_000,
    );
    client.fund_escrow(&id_a);
    client.start_execution(&id_a);
    client.submit_evidence(&id_a, &bytes32(&env, 5));
    client.approve_delivery(&id_a, &buyer);
    client.release_payment(&id_a, &provider);

    // Agreement B: Dispute full refund to buyer (2_000)
    let id_b = bytes32(&env, 72);
    client.create_agreement(
        &id_b,
        &bytes32(&env, 1),
        &bytes32(&env, 2),
        &buyer,
        &provider,
        &arbitrator,
        &token_id,
        &2_000,
        &bytes32(&env, 3),
        &bytes32(&env, 4),
        &5_000,
    );
    client.fund_escrow(&id_b);
    client.raise_dispute(&id_b, &buyer, &bytes32(&env, 6));
    let resolved_b = client.resolve_dispute(&id_b, &2_000, &0);
    assert_eq!(resolved_b.state, EscrowState::Refunded);
    // Settling after dispute-refund is forbidden
    assert_eq!(
        client
            .try_release_payment(&id_b, &provider)
            .unwrap_err()
            .unwrap(),
        EscrowError::AlreadyRefunded
    );

    // Agreement C: Dispute 50/50 split (1_000 -> 500/500)
    let id_c = bytes32(&env, 73);
    client.create_agreement(
        &id_c,
        &bytes32(&env, 1),
        &bytes32(&env, 2),
        &buyer,
        &provider,
        &arbitrator,
        &token_id,
        &1_000,
        &bytes32(&env, 3),
        &bytes32(&env, 4),
        &5_000,
    );
    client.fund_escrow(&id_c);
    client.raise_dispute(&id_c, &provider, &bytes32(&env, 7));
    client.resolve_dispute(&id_c, &500, &500);

    // Global conservation invariant: buyer + provider + escrow == initial_supply
    assert_eq!(tok.balance(&escrow_id), 0);
    assert_eq!(
        tok.balance(&buyer) + tok.balance(&provider) + tok.balance(&escrow_id),
        initial_supply
    );

    // Per-agreement accounting invariants: released + refunded == funded
    for id in [id_a, id_b, id_c] {
        let ag = client.get_agreement(&id);
        assert_eq!(ag.released_amount + ag.refunded_amount, ag.funded_amount);
        assert!(ag.released_amount <= ag.funded_amount);
        assert!(ag.refunded_amount <= ag.funded_amount);
    }
}

#[test]
fn invariant_dispute_overflow_boundary_rejected_safely() {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let escrow_id = env.register(TrustEscrow, ());
    let client = TrustEscrowClient::new(&env, &escrow_id);
    let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let token_id = sac.address();

    let buyer = Address::generate(&env);
    let provider = Address::generate(&env);
    let arbitrator = Address::generate(&env);
    token::StellarAssetClient::new(&env, &token_id).mint(&buyer, &1_000);

    let id = bytes32(&env, 81);
    client.create_agreement(
        &id,
        &bytes32(&env, 1),
        &bytes32(&env, 2),
        &buyer,
        &provider,
        &arbitrator,
        &token_id,
        &1_000,
        &bytes32(&env, 3),
        &bytes32(&env, 4),
        &5_000,
    );
    client.fund_escrow(&id);
    client.raise_dispute(&id, &buyer, &bytes32(&env, 5));

    // i128::MAX + 1 must return ArithmeticOverflow rather than wrapping
    assert_eq!(
        client
            .try_resolve_dispute(&id, &i128::MAX, &1)
            .unwrap_err()
            .unwrap(),
        EscrowError::ArithmeticOverflow
    );
}

#[test]
#[should_panic]
fn invariant_unauthenticated_create_agreement_panics() {
    let env = Env::default();
    // No mock_all_auths(): real require_auth() enforcement check
    env.ledger().set_timestamp(1_000);
    let escrow_id = env.register(TrustEscrow, ());
    let client = TrustEscrowClient::new(&env, &escrow_id);

    client.create_agreement(
        &bytes32(&env, 91),
        &bytes32(&env, 1),
        &bytes32(&env, 2),
        &Address::generate(&env),
        &Address::generate(&env),
        &Address::generate(&env),
        &Address::generate(&env),
        &100,
        &bytes32(&env, 3),
        &bytes32(&env, 4),
        &5_000,
    );
}
