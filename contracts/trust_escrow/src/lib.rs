#![no_std]

pub mod errors;
pub mod events;
pub mod storage;
pub mod types;

use soroban_sdk::{contract, contractimpl, token, Address, BytesN, Env};

use crate::errors::EscrowError;
use crate::events::{
    AgreementCancelled, AgreementCreated, DeliveryApproved, DisputeRaised, DisputeResolved,
    EscrowFunded, EscrowRefunded, EvidenceSubmitted, EvidenceVerified, ExecutionStarted,
    PaymentReleased,
};
use crate::types::{Agreement, EscrowState};

fn is_zero_bytes32(value: &BytesN<32>) -> bool {
    value.to_array().iter().all(|b| *b == 0)
}

fn bump_transition(env: &Env, agreement: &mut Agreement) -> Result<(), EscrowError> {
    agreement.transition_count = agreement
        .transition_count
        .checked_add(1)
        .ok_or(EscrowError::ArithmeticOverflow)?;
    agreement.updated_at = env.ledger().timestamp();
    Ok(())
}

#[contract]
pub struct TrustEscrow;

#[contractimpl]
impl TrustEscrow {
    pub fn version(_env: Env) -> u32 {
        1
    }

    /// Initializes the TrustEscrow protocol administrator once.
    pub fn initialize(env: Env, admin: Address) -> Result<(), EscrowError> {
        if storage::has_admin(&env) {
            return Err(EscrowError::AlreadyInitialized);
        }
        admin.require_auth();
        storage::set_admin(&env, &admin);
        storage::set_agreement_count(&env, 0);
        Ok(())
    }

    /// Configures an authorized ProofVerifier contract hook (Phase 5 integration). Admin only.
    pub fn set_proof_verifier(env: Env, verifier: Address) -> Result<(), EscrowError> {
        let admin = storage::get_admin(&env).ok_or(EscrowError::NotInitialized)?;
        admin.require_auth();
        storage::set_proof_verifier(&env, &verifier);
        Ok(())
    }

    pub fn get_agreement_count(env: Env) -> u64 {
        storage::get_agreement_count(&env)
    }

    /// Creates a new conditional escrow agreement in `Created` state.
    #[allow(clippy::too_many_arguments)]
    pub fn create_agreement(
        env: Env,
        agreement_id: BytesN<32>,
        buyer_agent: BytesN<32>,
        provider_agent: BytesN<32>,
        buyer_owner: Address,
        provider_owner: Address,
        arbitrator: Address,
        payment_asset: Address,
        payment_amount: i128,
        task_description_hash: BytesN<32>,
        acceptance_criteria_hash: BytesN<32>,
        deadline: u64,
    ) -> Result<Agreement, EscrowError> {
        buyer_owner.require_auth();

        if is_zero_bytes32(&agreement_id)
            || is_zero_bytes32(&buyer_agent)
            || is_zero_bytes32(&provider_agent)
            || is_zero_bytes32(&task_description_hash)
            || is_zero_bytes32(&acceptance_criteria_hash)
        {
            return Err(EscrowError::InvalidInput);
        }
        if storage::has_agreement(&env, &agreement_id) {
            return Err(EscrowError::AgreementAlreadyExists);
        }
        if buyer_agent == provider_agent
            || buyer_owner == provider_owner
            || arbitrator == buyer_owner
            || arbitrator == provider_owner
        {
            return Err(EscrowError::InvalidParticipants);
        }
        if payment_amount <= 0 {
            return Err(EscrowError::InvalidAmount);
        }

        let now = env.ledger().timestamp();
        if deadline <= now {
            return Err(EscrowError::InvalidDeadline);
        }

        let agreement = Agreement {
            agreement_id: agreement_id.clone(),
            buyer_agent,
            provider_agent,
            buyer_owner: buyer_owner.clone(),
            provider_owner: provider_owner.clone(),
            arbitrator,
            payment_asset: payment_asset.clone(),
            payment_amount,
            funded_amount: 0,
            released_amount: 0,
            refunded_amount: 0,
            task_description_hash,
            acceptance_criteria_hash,
            evidence_commitment: None,
            evidence_verified: false,
            dispute_reason_hash: None,
            deadline,
            state: EscrowState::Created,
            creation_ledger: env.ledger().sequence(),
            created_at: now,
            updated_at: now,
            transition_count: 1,
        };

        let next_count = storage::get_agreement_count(&env)
            .checked_add(1)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        storage::set_agreement_count(&env, next_count);
        storage::put_agreement(&env, &agreement);

        AgreementCreated {
            agreement_id,
            buyer_owner,
            provider_owner,
            payment_asset,
            payment_amount,
            deadline,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Cancels an unfunded agreement (`Created -> Cancelled`). Buyer owner only.
    pub fn cancel_agreement(env: Env, agreement_id: BytesN<32>) -> Result<Agreement, EscrowError> {
        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        agreement.buyer_owner.require_auth();

        if agreement.state != EscrowState::Created {
            return Err(EscrowError::InvalidStateTransition);
        }

        agreement.state = EscrowState::Cancelled;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        AgreementCancelled {
            agreement_id,
            buyer_owner: agreement.buyer_owner.clone(),
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Funds escrow custody by transferring `payment_amount` of `payment_asset`
    /// from `buyer_owner` into this contract (`Created -> Funded`).
    pub fn fund_escrow(env: Env, agreement_id: BytesN<32>) -> Result<Agreement, EscrowError> {
        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        agreement.buyer_owner.require_auth();

        match agreement.state {
            EscrowState::Created => {}
            EscrowState::Funded => return Err(EscrowError::AlreadyFunded),
            _ => return Err(EscrowError::InvalidStateTransition),
        }

        if env.ledger().timestamp() >= agreement.deadline {
            return Err(EscrowError::AgreementExpired);
        }

        // Effects before external token transfer
        agreement.funded_amount = agreement.payment_amount;
        agreement.state = EscrowState::Funded;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        let token_client = token::Client::new(&env, &agreement.payment_asset);
        let contract_addr = env.current_contract_address();
        token_client.transfer(
            &agreement.buyer_owner,
            &contract_addr,
            &agreement.payment_amount,
        );

        EscrowFunded {
            agreement_id,
            buyer_owner: agreement.buyer_owner.clone(),
            amount: agreement.payment_amount,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Provider begins execution of a funded agreement (`Funded -> InProgress`).
    pub fn start_execution(env: Env, agreement_id: BytesN<32>) -> Result<Agreement, EscrowError> {
        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        agreement.provider_owner.require_auth();

        if agreement.state != EscrowState::Funded {
            return Err(EscrowError::InvalidStateTransition);
        }
        if env.ledger().timestamp() >= agreement.deadline {
            return Err(EscrowError::AgreementExpired);
        }

        agreement.state = EscrowState::InProgress;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        ExecutionStarted {
            agreement_id,
            provider_owner: agreement.provider_owner.clone(),
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Provider submits a non-zero evidence hash commitment (`InProgress -> EvidenceSubmitted`).
    pub fn submit_evidence(
        env: Env,
        agreement_id: BytesN<32>,
        evidence_commitment: BytesN<32>,
    ) -> Result<Agreement, EscrowError> {
        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        agreement.provider_owner.require_auth();

        if is_zero_bytes32(&evidence_commitment) {
            return Err(EscrowError::InvalidInput);
        }
        if agreement.evidence_commitment.is_some() {
            return Err(EscrowError::EvidenceAlreadySubmitted);
        }
        if agreement.state != EscrowState::InProgress {
            return Err(EscrowError::InvalidStateTransition);
        }
        if env.ledger().timestamp() >= agreement.deadline {
            return Err(EscrowError::AgreementExpired);
        }

        agreement.evidence_commitment = Some(evidence_commitment.clone());
        agreement.state = EscrowState::EvidenceSubmitted;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        EvidenceSubmitted {
            agreement_id,
            provider_owner: agreement.provider_owner.clone(),
            evidence_commitment,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Hook allowing the configured ProofVerifier contract to mark submitted evidence as verified.
    pub fn mark_evidence_verified(
        env: Env,
        agreement_id: BytesN<32>,
    ) -> Result<Agreement, EscrowError> {
        let verifier = storage::get_proof_verifier(&env).ok_or(EscrowError::Unauthorized)?;
        verifier.require_auth();

        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        if agreement.state != EscrowState::EvidenceSubmitted {
            return Err(EscrowError::InvalidStateTransition);
        }

        agreement.evidence_verified = true;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        EvidenceVerified {
            agreement_id,
            verifier,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Buyer approves submitted delivery (`EvidenceSubmitted -> Approved`).
    /// Explicitly rejects provider self-approval.
    pub fn approve_delivery(
        env: Env,
        agreement_id: BytesN<32>,
        caller: Address,
    ) -> Result<Agreement, EscrowError> {
        caller.require_auth();

        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;

        if caller == agreement.provider_owner {
            return Err(EscrowError::SelfApprovalForbidden);
        }
        if caller != agreement.buyer_owner {
            return Err(EscrowError::Unauthorized);
        }
        if agreement.state != EscrowState::EvidenceSubmitted {
            return Err(EscrowError::InvalidStateTransition);
        }

        agreement.state = EscrowState::Approved;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        DeliveryApproved {
            agreement_id,
            buyer_owner: agreement.buyer_owner.clone(),
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Releases escrowed funds to `provider_owner` once approved (`Approved -> Settled`).
    /// Protected against double settlement via state check and CEI ordering.
    pub fn release_payment(
        env: Env,
        agreement_id: BytesN<32>,
        caller: Address,
    ) -> Result<Agreement, EscrowError> {
        caller.require_auth();

        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;

        if caller != agreement.buyer_owner && caller != agreement.provider_owner {
            return Err(EscrowError::Unauthorized);
        }
        match agreement.state {
            EscrowState::Approved => {}
            EscrowState::Settled => return Err(EscrowError::AlreadySettled),
            EscrowState::Refunded => return Err(EscrowError::AlreadyRefunded),
            _ => return Err(EscrowError::InvalidStateTransition),
        }
        if agreement.released_amount != 0 || agreement.refunded_amount != 0 {
            return Err(EscrowError::AlreadySettled);
        }

        let payout = agreement.funded_amount;
        if payout <= 0 {
            return Err(EscrowError::InvalidAmount);
        }

        // Effects before external token transfer (CEI)
        agreement.released_amount = payout;
        agreement.state = EscrowState::Settled;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        let token_client = token::Client::new(&env, &agreement.payment_asset);
        let contract_addr = env.current_contract_address();
        token_client.transfer(&contract_addr, &agreement.provider_owner, &payout);

        PaymentReleased {
            agreement_id,
            provider_owner: agreement.provider_owner.clone(),
            amount: payout,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Deterministic expiry refund for buyer when provider failed to submit evidence
    /// before `deadline` (`Funded | InProgress -> Refunded`).
    pub fn request_refund(env: Env, agreement_id: BytesN<32>) -> Result<Agreement, EscrowError> {
        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        agreement.buyer_owner.require_auth();

        match agreement.state {
            EscrowState::Funded | EscrowState::InProgress => {}
            EscrowState::Refunded => return Err(EscrowError::AlreadyRefunded),
            EscrowState::Settled => return Err(EscrowError::AlreadySettled),
            _ => return Err(EscrowError::InvalidStateTransition),
        }
        if env.ledger().timestamp() < agreement.deadline {
            return Err(EscrowError::AgreementNotExpired);
        }
        if agreement.refunded_amount != 0 || agreement.released_amount != 0 {
            return Err(EscrowError::AlreadyRefunded);
        }

        let refund = agreement.funded_amount;

        // Effects before external token transfer (CEI)
        agreement.refunded_amount = refund;
        agreement.state = EscrowState::Refunded;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        let token_client = token::Client::new(&env, &agreement.payment_asset);
        let contract_addr = env.current_contract_address();
        token_client.transfer(&contract_addr, &agreement.buyer_owner, &refund);

        EscrowRefunded {
            agreement_id,
            buyer_owner: agreement.buyer_owner.clone(),
            amount: refund,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Raises a dispute locking escrowed funds until explicit arbitrator resolution
    /// (`Funded | InProgress | EvidenceSubmitted -> Disputed`).
    pub fn raise_dispute(
        env: Env,
        agreement_id: BytesN<32>,
        caller: Address,
        reason_hash: BytesN<32>,
    ) -> Result<Agreement, EscrowError> {
        caller.require_auth();

        if is_zero_bytes32(&reason_hash) {
            return Err(EscrowError::InvalidInput);
        }

        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        if caller != agreement.buyer_owner && caller != agreement.provider_owner {
            return Err(EscrowError::Unauthorized);
        }

        match agreement.state {
            EscrowState::Funded | EscrowState::InProgress | EscrowState::EvidenceSubmitted => {}
            _ => return Err(EscrowError::InvalidStateTransition),
        }

        agreement.dispute_reason_hash = Some(reason_hash.clone());
        agreement.state = EscrowState::Disputed;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        DisputeRaised {
            agreement_id,
            actor: caller,
            reason_hash,
        }
        .publish(&env);

        Ok(agreement)
    }

    /// Resolves a disputed agreement. Strictly callable ONLY by `agreement.arbitrator`.
    /// `buyer_payout + provider_payout` must exactly equal `funded_amount`.
    pub fn resolve_dispute(
        env: Env,
        agreement_id: BytesN<32>,
        buyer_payout: i128,
        provider_payout: i128,
    ) -> Result<Agreement, EscrowError> {
        let mut agreement =
            storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)?;
        agreement.arbitrator.require_auth();

        if agreement.state != EscrowState::Disputed {
            return Err(EscrowError::InvalidStateTransition);
        }
        if buyer_payout < 0 || provider_payout < 0 {
            return Err(EscrowError::InvalidPayoutSplit);
        }

        let total = buyer_payout
            .checked_add(provider_payout)
            .ok_or(EscrowError::ArithmeticOverflow)?;
        if total != agreement.funded_amount {
            return Err(EscrowError::InvalidPayoutSplit);
        }

        let final_state = if provider_payout == 0 {
            EscrowState::Refunded
        } else {
            EscrowState::Settled
        };

        // Effects before external token transfers (CEI)
        agreement.refunded_amount = buyer_payout;
        agreement.released_amount = provider_payout;
        agreement.state = final_state;
        bump_transition(&env, &mut agreement)?;
        storage::put_agreement(&env, &agreement);
        storage::extend_instance_ttl(&env);

        let token_client = token::Client::new(&env, &agreement.payment_asset);
        let contract_addr = env.current_contract_address();
        if buyer_payout > 0 {
            token_client.transfer(&contract_addr, &agreement.buyer_owner, &buyer_payout);
        }
        if provider_payout > 0 {
            token_client.transfer(&contract_addr, &agreement.provider_owner, &provider_payout);
        }

        DisputeResolved {
            agreement_id,
            arbitrator: agreement.arbitrator.clone(),
            buyer_payout,
            provider_payout,
            final_state,
        }
        .publish(&env);

        Ok(agreement)
    }

    pub fn get_agreement(env: Env, agreement_id: BytesN<32>) -> Result<Agreement, EscrowError> {
        storage::get_agreement(&env, &agreement_id).ok_or(EscrowError::AgreementNotFound)
    }
}

#[cfg(test)]
mod invariants;
#[cfg(test)]
mod tests;
