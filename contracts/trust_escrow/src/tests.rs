use soroban_sdk::testutils::{Address as _, Ledger as _};
use soroban_sdk::{token, Address, BytesN, Env};

use crate::errors::EscrowError;
use crate::types::EscrowState;
use crate::{TrustEscrow, TrustEscrowClient};

fn bytes32(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

struct TestCtx {
    env: Env,
    escrow_id: Address,
    token_id: Address,
    buyer_owner: Address,
    provider_owner: Address,
    arbitrator: Address,
    stranger: Address,
}

fn setup() -> TestCtx {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_000);

    let escrow_id = env.register(TrustEscrow, ());
    let client = TrustEscrowClient::new(&env, &escrow_id);
    let admin = Address::generate(&env);
    client.initialize(&admin);

    let token_admin = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(token_admin);
    let token_id = sac.address();

    let buyer_owner = Address::generate(&env);
    let provider_owner = Address::generate(&env);
    let arbitrator = Address::generate(&env);
    let stranger = Address::generate(&env);

    // Mint 10_000 test tokens to buyer_owner
    token::StellarAssetClient::new(&env, &token_id).mint(&buyer_owner, &10_000);

    TestCtx {
        env,
        escrow_id,
        token_id,
        buyer_owner,
        provider_owner,
        arbitrator,
        stranger,
    }
}

fn create_default_agreement(ctx: &TestCtx, id_byte: u8, amount: i128, deadline: u64) -> BytesN<32> {
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);
    let agreement_id = bytes32(&ctx.env, id_byte);
    client.create_agreement(
        &agreement_id,
        &bytes32(&ctx.env, 101),
        &bytes32(&ctx.env, 102),
        &ctx.buyer_owner,
        &ctx.provider_owner,
        &ctx.arbitrator,
        &ctx.token_id,
        &amount,
        &bytes32(&ctx.env, 201),
        &bytes32(&ctx.env, 202),
        &deadline,
    );
    agreement_id
}

#[test]
fn test_full_happy_path_lifecycle_and_token_custody() {
    let ctx = setup();
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let id = create_default_agreement(&ctx, 1, 1_500, 5_000);
    assert_eq!(client.get_agreement(&id).state, EscrowState::Created);
    assert_eq!(tok.balance(&ctx.buyer_owner), 10_000);
    assert_eq!(tok.balance(&ctx.escrow_id), 0);

    // Fund escrow -> tokens move to escrow custody
    let funded = client.fund_escrow(&id);
    assert_eq!(funded.state, EscrowState::Funded);
    assert_eq!(funded.funded_amount, 1_500);
    assert_eq!(tok.balance(&ctx.buyer_owner), 8_500);
    assert_eq!(tok.balance(&ctx.escrow_id), 1_500);

    // Start execution
    let started = client.start_execution(&id);
    assert_eq!(started.state, EscrowState::InProgress);

    // Submit evidence
    let evidence = bytes32(&ctx.env, 77);
    let submitted = client.submit_evidence(&id, &evidence);
    assert_eq!(submitted.state, EscrowState::EvidenceSubmitted);
    assert_eq!(submitted.evidence_commitment, Some(evidence));

    // Repeated evidence submission rejected
    assert_eq!(
        client
            .try_submit_evidence(&id, &bytes32(&ctx.env, 78))
            .unwrap_err()
            .unwrap(),
        EscrowError::EvidenceAlreadySubmitted
    );

    // Provider self-approval strictly forbidden
    assert_eq!(
        client
            .try_approve_delivery(&id, &ctx.provider_owner)
            .unwrap_err()
            .unwrap(),
        EscrowError::SelfApprovalForbidden
    );
    // Stranger approval strictly forbidden
    assert_eq!(
        client
            .try_approve_delivery(&id, &ctx.stranger)
            .unwrap_err()
            .unwrap(),
        EscrowError::Unauthorized
    );

    // Buyer approves delivery
    let approved = client.approve_delivery(&id, &ctx.buyer_owner);
    assert_eq!(approved.state, EscrowState::Approved);

    // Release payment -> provider receives exact 1_500, escrow holds 0
    let settled = client.release_payment(&id, &ctx.provider_owner);
    assert_eq!(settled.state, EscrowState::Settled);
    assert_eq!(settled.released_amount, 1_500);
    assert_eq!(tok.balance(&ctx.provider_owner), 1_500);
    assert_eq!(tok.balance(&ctx.escrow_id), 0);

    // Double settlement strictly rejected
    assert_eq!(
        client
            .try_release_payment(&id, &ctx.provider_owner)
            .unwrap_err()
            .unwrap(),
        EscrowError::AlreadySettled
    );
    // Refund after settlement strictly rejected
    ctx.env.ledger().set_timestamp(6_000);
    assert_eq!(
        client.try_request_refund(&id).unwrap_err().unwrap(),
        EscrowError::AlreadySettled
    );
}

#[test]
fn test_timeout_refund_and_duplicate_refund_protection() {
    let ctx = setup();
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let id = create_default_agreement(&ctx, 2, 2_000, 3_000);
    client.fund_escrow(&id);
    assert_eq!(tok.balance(&ctx.buyer_owner), 8_000);

    // Refund before deadline rejected
    assert_eq!(
        client.try_request_refund(&id).unwrap_err().unwrap(),
        EscrowError::AgreementNotExpired
    );

    // Advance past deadline -> refund succeeds
    ctx.env.ledger().set_timestamp(3_000);
    let refunded = client.request_refund(&id);
    assert_eq!(refunded.state, EscrowState::Refunded);
    assert_eq!(refunded.refunded_amount, 2_000);
    assert_eq!(tok.balance(&ctx.buyer_owner), 10_000);
    assert_eq!(tok.balance(&ctx.escrow_id), 0);

    // Duplicate refund rejected
    assert_eq!(
        client.try_request_refund(&id).unwrap_err().unwrap(),
        EscrowError::AlreadyRefunded
    );
    // Cannot settle a refunded escrow
    assert_eq!(
        client
            .try_release_payment(&id, &ctx.provider_owner)
            .unwrap_err()
            .unwrap(),
        EscrowError::AlreadyRefunded
    );
}

#[test]
fn test_dispute_and_arbitrator_split_resolution() {
    let ctx = setup();
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);
    let tok = token::Client::new(&ctx.env, &ctx.token_id);

    let id = create_default_agreement(&ctx, 3, 1_000, 5_000);
    client.fund_escrow(&id);
    client.start_execution(&id);
    client.submit_evidence(&id, &bytes32(&ctx.env, 88));

    // Stranger cannot raise dispute
    assert_eq!(
        client
            .try_raise_dispute(&id, &ctx.stranger, &bytes32(&ctx.env, 90))
            .unwrap_err()
            .unwrap(),
        EscrowError::Unauthorized
    );

    // Buyer raises dispute -> funds locked
    let disputed = client.raise_dispute(&id, &ctx.buyer_owner, &bytes32(&ctx.env, 91));
    assert_eq!(disputed.state, EscrowState::Disputed);

    // Buyer cannot refund while disputed even after deadline
    ctx.env.ledger().set_timestamp(9_999);
    assert_eq!(
        client.try_request_refund(&id).unwrap_err().unwrap(),
        EscrowError::InvalidStateTransition
    );

    // Invalid payout splits rejected (over-release, under-release, negative)
    assert_eq!(
        client
            .try_resolve_dispute(&id, &600, &500)
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidPayoutSplit
    );
    assert_eq!(
        client
            .try_resolve_dispute(&id, &400, &400)
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidPayoutSplit
    );
    assert_eq!(
        client
            .try_resolve_dispute(&id, &-100, &1_100)
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidPayoutSplit
    );

    // Arbitrator resolves with 400 refund to buyer / 600 settlement to provider
    let resolved = client.resolve_dispute(&id, &400, &600);
    assert_eq!(resolved.state, EscrowState::Settled);
    assert_eq!(resolved.refunded_amount, 400);
    assert_eq!(resolved.released_amount, 600);
    assert_eq!(tok.balance(&ctx.buyer_owner), 9_400);
    assert_eq!(tok.balance(&ctx.provider_owner), 600);
    assert_eq!(tok.balance(&ctx.escrow_id), 0);

    // Cannot resolve twice
    assert_eq!(
        client
            .try_resolve_dispute(&id, &400, &600)
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidStateTransition
    );
}

#[test]
fn test_cancel_unfunded_and_invalid_transitions() {
    let ctx = setup();
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);

    let id = create_default_agreement(&ctx, 4, 500, 5_000);

    // Cannot start execution or submit evidence or release before funding
    assert_eq!(
        client.try_start_execution(&id).unwrap_err().unwrap(),
        EscrowError::InvalidStateTransition
    );
    assert_eq!(
        client
            .try_submit_evidence(&id, &bytes32(&ctx.env, 12))
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidStateTransition
    );
    assert_eq!(
        client
            .try_release_payment(&id, &ctx.provider_owner)
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidStateTransition
    );

    // Cancel unfunded agreement succeeds
    let cancelled = client.cancel_agreement(&id);
    assert_eq!(cancelled.state, EscrowState::Cancelled);

    // Cannot fund a cancelled agreement
    assert_eq!(
        client.try_fund_escrow(&id).unwrap_err().unwrap(),
        EscrowError::InvalidStateTransition
    );
}

#[test]
fn test_invalid_participants_amount_deadline_and_verifier_hook() {
    let ctx = setup();
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);

    // Same buyer and provider owner rejected
    assert_eq!(
        client
            .try_create_agreement(
                &bytes32(&ctx.env, 10),
                &bytes32(&ctx.env, 11),
                &bytes32(&ctx.env, 12),
                &ctx.buyer_owner,
                &ctx.buyer_owner,
                &ctx.arbitrator,
                &ctx.token_id,
                &100,
                &bytes32(&ctx.env, 13),
                &bytes32(&ctx.env, 14),
                &5_000,
            )
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidParticipants
    );

    // Zero / negative amount rejected
    assert_eq!(
        client
            .try_create_agreement(
                &bytes32(&ctx.env, 10),
                &bytes32(&ctx.env, 11),
                &bytes32(&ctx.env, 12),
                &ctx.buyer_owner,
                &ctx.provider_owner,
                &ctx.arbitrator,
                &ctx.token_id,
                &0,
                &bytes32(&ctx.env, 13),
                &bytes32(&ctx.env, 14),
                &5_000,
            )
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidAmount
    );

    // Past deadline rejected
    assert_eq!(
        client
            .try_create_agreement(
                &bytes32(&ctx.env, 10),
                &bytes32(&ctx.env, 11),
                &bytes32(&ctx.env, 12),
                &ctx.buyer_owner,
                &ctx.provider_owner,
                &ctx.arbitrator,
                &ctx.token_id,
                &100,
                &bytes32(&ctx.env, 13),
                &bytes32(&ctx.env, 14),
                &1_000,
            )
            .unwrap_err()
            .unwrap(),
        EscrowError::InvalidDeadline
    );

    // ProofVerifier hook test
    let verifier = Address::generate(&ctx.env);
    client.set_proof_verifier(&verifier);
    let id = create_default_agreement(&ctx, 15, 500, 5_000);
    client.fund_escrow(&id);
    client.start_execution(&id);
    client.submit_evidence(&id, &bytes32(&ctx.env, 55));
    let verified = client.mark_evidence_verified(&id);
    assert!(verified.evidence_verified);
}

#[test]
#[should_panic]
fn test_insufficient_buyer_balance_fails_funding_atomically() {
    let ctx = setup();
    let client = TrustEscrowClient::new(&ctx.env, &ctx.escrow_id);
    // Buyer only has 10_000; attempt to fund 20_000 must fail atomically in SAC transfer
    let id = create_default_agreement(&ctx, 20, 20_000, 5_000);
    client.fund_escrow(&id);
}
