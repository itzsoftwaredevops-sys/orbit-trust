#![no_std]

pub mod errors;
pub mod events;
pub mod storage;
pub mod types;

use soroban_sdk::{contract, contractimpl, Address, BytesN, Env, Vec};

use crate::errors::ReputationError;
use crate::events::{
    AgentReputationUpdated, IssuerAuthorized, IssuerRevoked, IssuerSuspended,
    RegistryConfigurationUpdated, RegistryInitialized, ReputationRecordCreated,
    ReputationRecordSuperseded,
};
use crate::types::{
    AgentReputationSummary, IssuerRecord, IssuerStatus, ReputationOutcome, ReputationRecord,
    ReputationSourceType, ALL_SOURCES_MASK, MAX_PAGE_LIMIT, RECORD_SCHEMA_VERSION,
};

fn is_zero_bytes32(value: &BytesN<32>) -> bool {
    value.to_array().iter().all(|b| *b == 0)
}

fn require_active_issuer_for_source(
    env: &Env,
    issuer: &Address,
    source_type: ReputationSourceType,
) -> Result<(), ReputationError> {
    issuer.require_auth();
    let rec = storage::get_issuer(env, issuer).ok_or(ReputationError::IssuerNotFound)?;
    match rec.status {
        IssuerStatus::Active => {}
        IssuerStatus::Suspended => return Err(ReputationError::IssuerNotActive),
        IssuerStatus::Revoked => return Err(ReputationError::IssuerRevoked),
    }
    if (rec.allowed_sources_mask & source_type.permission_bit()) == 0 {
        return Err(ReputationError::IssuerNotPermittedForSource);
    }
    Ok(())
}

fn apply_outcome_to_summary(
    summary: &mut AgentReputationSummary,
    outcome: ReputationOutcome,
    amount: i128,
) -> Result<(), ReputationError> {
    match outcome {
        ReputationOutcome::Completed => {
            summary.completions = summary
                .completions
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
            summary.total_settled_amount = summary
                .total_settled_amount
                .checked_add(amount)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::Settled => {
            summary.settlements = summary
                .settlements
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
            summary.total_settled_amount = summary
                .total_settled_amount
                .checked_add(amount)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::Disputed => {
            summary.disputes = summary
                .disputes
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::ResolvedForBuyer => {
            summary.resolved_for_buyer = summary
                .resolved_for_buyer
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::ResolvedForProvider => {
            summary.resolved_for_provider = summary
                .resolved_for_provider
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::Refunded => {
            summary.refunds = summary
                .refunds
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::Cancelled => {
            summary.cancellations = summary
                .cancellations
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
        ReputationOutcome::Failed => {
            summary.failures = summary
                .failures
                .checked_add(1)
                .ok_or(ReputationError::ArithmeticOverflow)?;
        }
    }
    Ok(())
}

#[contract]
pub struct ReputationRegistry;

#[contractimpl]
impl ReputationRegistry {
    pub fn version(_env: Env) -> u32 {
        1
    }

    /// Initializes the ReputationRegistry administrator once.
    pub fn initialize(env: Env, admin: Address) -> Result<(), ReputationError> {
        if storage::has_admin(&env) {
            return Err(ReputationError::AlreadyInitialized);
        }
        admin.require_auth();
        storage::set_admin(&env, &admin);
        storage::set_total_record_count(&env, 0);

        RegistryInitialized {
            admin,
            ledger: env.ledger().sequence(),
        }
        .publish(&env);
        Ok(())
    }

    pub fn get_admin(env: Env) -> Result<Address, ReputationError> {
        storage::get_admin(&env).ok_or(ReputationError::NotInitialized)
    }

    /// Links the deployed TrustEscrow contract address for provenance reference. Admin only.
    pub fn set_trust_escrow(env: Env, trust_escrow: Address) -> Result<(), ReputationError> {
        let admin = storage::get_admin(&env).ok_or(ReputationError::NotInitialized)?;
        admin.require_auth();
        storage::set_trust_escrow(&env, &trust_escrow);

        RegistryConfigurationUpdated {
            admin,
            trust_escrow,
        }
        .publish(&env);
        Ok(())
    }

    pub fn get_trust_escrow(env: Env) -> Option<Address> {
        storage::get_trust_escrow(&env)
    }

    /// Registers or re-activates a trusted reputation record issuer with explicit source-type bitmask.
    /// Permanently revoked issuers cannot be re-activated.
    pub fn register_issuer(
        env: Env,
        issuer: Address,
        allowed_sources_mask: u32,
    ) -> Result<IssuerRecord, ReputationError> {
        let admin = storage::get_admin(&env).ok_or(ReputationError::NotInitialized)?;
        admin.require_auth();

        if allowed_sources_mask == 0 || (allowed_sources_mask & !ALL_SOURCES_MASK) != 0 {
            return Err(ReputationError::InvalidInput);
        }

        let now = env.ledger().timestamp();
        let existing = storage::get_issuer(&env, &issuer);
        if let Some(prev) = &existing {
            if prev.status == IssuerStatus::Revoked {
                return Err(ReputationError::IssuerRevoked);
            }
        }

        let record = IssuerRecord {
            issuer: issuer.clone(),
            status: IssuerStatus::Active,
            allowed_sources_mask,
            registered_at: existing.map(|e| e.registered_at).unwrap_or(now),
            updated_at: now,
        };
        storage::put_issuer(&env, &record);
        storage::extend_instance_ttl(&env);

        IssuerAuthorized {
            issuer,
            allowed_sources_mask,
            admin,
        }
        .publish(&env);
        Ok(record)
    }

    /// Temporarily suspends an active issuer. Admin only.
    pub fn suspend_issuer(env: Env, issuer: Address) -> Result<IssuerRecord, ReputationError> {
        let admin = storage::get_admin(&env).ok_or(ReputationError::NotInitialized)?;
        admin.require_auth();

        let mut record =
            storage::get_issuer(&env, &issuer).ok_or(ReputationError::IssuerNotFound)?;
        if record.status == IssuerStatus::Revoked {
            return Err(ReputationError::IssuerRevoked);
        }
        record.status = IssuerStatus::Suspended;
        record.updated_at = env.ledger().timestamp();
        storage::put_issuer(&env, &record);

        IssuerSuspended { issuer, admin }.publish(&env);
        Ok(record)
    }

    /// Permanently revokes an issuer's authorization. Cannot be undone. Admin only.
    pub fn revoke_issuer(env: Env, issuer: Address) -> Result<IssuerRecord, ReputationError> {
        let admin = storage::get_admin(&env).ok_or(ReputationError::NotInitialized)?;
        admin.require_auth();

        let mut record =
            storage::get_issuer(&env, &issuer).ok_or(ReputationError::IssuerNotFound)?;
        record.status = IssuerStatus::Revoked;
        record.allowed_sources_mask = 0;
        record.updated_at = env.ledger().timestamp();
        storage::put_issuer(&env, &record);

        IssuerRevoked { issuer, admin }.publish(&env);
        Ok(record)
    }

    pub fn get_issuer(env: Env, issuer: Address) -> Result<IssuerRecord, ReputationError> {
        storage::get_issuer(&env, &issuer).ok_or(ReputationError::IssuerNotFound)
    }

    /// Core authorized entrypoint to append an immutable reputation record.
    #[allow(clippy::too_many_arguments)]
    pub fn record_reputation(
        env: Env,
        issuer: Address,
        record_id: BytesN<32>,
        agent_id: BytesN<32>,
        counterparty_id: Option<BytesN<32>>,
        source_type: ReputationSourceType,
        source_id: BytesN<32>,
        outcome: ReputationOutcome,
        evidence_hash: BytesN<32>,
        amount: i128,
    ) -> Result<ReputationRecord, ReputationError> {
        if !storage::has_admin(&env) {
            return Err(ReputationError::NotInitialized);
        }
        require_active_issuer_for_source(&env, &issuer, source_type)?;

        if is_zero_bytes32(&record_id)
            || is_zero_bytes32(&agent_id)
            || is_zero_bytes32(&source_id)
            || is_zero_bytes32(&evidence_hash)
            || amount < 0
        {
            return Err(ReputationError::InvalidInput);
        }
        if let Some(cp) = &counterparty_id {
            if is_zero_bytes32(cp) {
                return Err(ReputationError::InvalidInput);
            }
            if cp == &agent_id {
                return Err(ReputationError::SelfRatingForbidden);
            }
        }

        if storage::has_record(&env, &record_id) {
            return Err(ReputationError::RecordAlreadyExists);
        }
        if storage::has_source_used(&env, &agent_id, source_type, &source_id) {
            return Err(ReputationError::DuplicateSourceRecord);
        }

        let now = env.ledger().timestamp();
        let ledger = env.ledger().sequence();
        let mut summary = storage::get_agent_summary(&env, &agent_id);
        let index = summary.total_records;
        summary.total_records = summary
            .total_records
            .checked_add(1)
            .ok_or(ReputationError::ArithmeticOverflow)?;
        apply_outcome_to_summary(&mut summary, outcome, amount)?;
        summary.last_updated_at = now;

        let total_count = storage::get_total_record_count(&env)
            .checked_add(1)
            .ok_or(ReputationError::ArithmeticOverflow)?;

        let record = ReputationRecord {
            record_id: record_id.clone(),
            agent_id: agent_id.clone(),
            counterparty_id,
            source_type,
            source_id: source_id.clone(),
            outcome,
            evidence_hash: evidence_hash.clone(),
            amount,
            issuer: issuer.clone(),
            created_at: now,
            ledger,
            schema_version: RECORD_SCHEMA_VERSION,
            superseded_by: None,
        };

        storage::put_record(&env, &record);
        storage::mark_source_used(&env, &agent_id, source_type, &source_id);
        storage::put_agent_record_index(&env, &agent_id, index, &record_id);
        storage::put_agent_summary(&env, &summary);
        storage::set_total_record_count(&env, total_count);

        ReputationRecordCreated {
            record_id,
            agent_id: agent_id.clone(),
            source_id,
            source_type,
            outcome,
            evidence_hash,
            amount,
            issuer,
            ledger,
        }
        .publish(&env);

        AgentReputationUpdated {
            agent_id,
            total_records: summary.total_records,
            completions: summary.completions,
            settlements: summary.settlements,
            disputes: summary.disputes,
            total_settled_amount: summary.total_settled_amount,
        }
        .publish(&env);

        Ok(record)
    }

    /// Strongly-typed convenience wrapper for EscrowAgreement completion.
    #[allow(clippy::too_many_arguments)]
    pub fn record_completion(
        env: Env,
        issuer: Address,
        record_id: BytesN<32>,
        agent_id: BytesN<32>,
        counterparty_id: BytesN<32>,
        agreement_id: BytesN<32>,
        evidence_hash: BytesN<32>,
        settled_amount: i128,
    ) -> Result<ReputationRecord, ReputationError> {
        Self::record_reputation(
            env,
            issuer,
            record_id,
            agent_id,
            Some(counterparty_id),
            ReputationSourceType::EscrowAgreement,
            agreement_id,
            ReputationOutcome::Completed,
            evidence_hash,
            settled_amount,
        )
    }

    /// Strongly-typed convenience wrapper for confirmed x402 / Stellar payment settlement.
    #[allow(clippy::too_many_arguments)]
    pub fn record_payment_settlement(
        env: Env,
        issuer: Address,
        record_id: BytesN<32>,
        agent_id: BytesN<32>,
        counterparty_id: BytesN<32>,
        payment_id: BytesN<32>,
        evidence_hash: BytesN<32>,
        amount: i128,
    ) -> Result<ReputationRecord, ReputationError> {
        Self::record_reputation(
            env,
            issuer,
            record_id,
            agent_id,
            Some(counterparty_id),
            ReputationSourceType::PaymentSettlement,
            payment_id,
            ReputationOutcome::Settled,
            evidence_hash,
            amount,
        )
    }

    /// Strongly-typed convenience wrapper for dispute initiation or resolution.
    #[allow(clippy::too_many_arguments)]
    pub fn record_dispute_outcome(
        env: Env,
        issuer: Address,
        record_id: BytesN<32>,
        agent_id: BytesN<32>,
        counterparty_id: BytesN<32>,
        agreement_id: BytesN<32>,
        outcome: ReputationOutcome,
        evidence_hash: BytesN<32>,
    ) -> Result<ReputationRecord, ReputationError> {
        if !matches!(
            outcome,
            ReputationOutcome::Disputed
                | ReputationOutcome::ResolvedForBuyer
                | ReputationOutcome::ResolvedForProvider
        ) {
            return Err(ReputationError::InvalidOutcomeForSource);
        }
        Self::record_reputation(
            env,
            issuer,
            record_id,
            agent_id,
            Some(counterparty_id),
            ReputationSourceType::DisputeResolution,
            agreement_id,
            outcome,
            evidence_hash,
            0,
        )
    }

    /// Strongly-typed convenience wrapper for verified refunds.
    #[allow(clippy::too_many_arguments)]
    pub fn record_refund(
        env: Env,
        issuer: Address,
        record_id: BytesN<32>,
        agent_id: BytesN<32>,
        counterparty_id: BytesN<32>,
        source_id: BytesN<32>,
        evidence_hash: BytesN<32>,
        amount: i128,
    ) -> Result<ReputationRecord, ReputationError> {
        Self::record_reputation(
            env,
            issuer,
            record_id,
            agent_id,
            Some(counterparty_id),
            ReputationSourceType::Refund,
            source_id,
            ReputationOutcome::Refunded,
            evidence_hash,
            amount,
        )
    }

    /// Appends an authorized superseding record while preserving the original record immutably.
    pub fn supersede_record(
        env: Env,
        issuer: Address,
        original_record_id: BytesN<32>,
        new_record_id: BytesN<32>,
        new_outcome: ReputationOutcome,
        new_evidence_hash: BytesN<32>,
    ) -> Result<ReputationRecord, ReputationError> {
        if !storage::has_admin(&env) {
            return Err(ReputationError::NotInitialized);
        }
        if is_zero_bytes32(&new_record_id) || is_zero_bytes32(&new_evidence_hash) {
            return Err(ReputationError::InvalidInput);
        }
        if storage::has_record(&env, &new_record_id) {
            return Err(ReputationError::RecordAlreadyExists);
        }

        let mut original = storage::get_record(&env, &original_record_id)
            .ok_or(ReputationError::RecordNotFound)?;
        if original.superseded_by.is_some() {
            return Err(ReputationError::AlreadySuperseded);
        }
        require_active_issuer_for_source(&env, &issuer, original.source_type)?;

        let now = env.ledger().timestamp();
        let ledger = env.ledger().sequence();
        original.superseded_by = Some(new_record_id.clone());
        storage::put_record(&env, &original);

        let mut summary = storage::get_agent_summary(&env, &original.agent_id);
        let index = summary.total_records;
        summary.total_records = summary
            .total_records
            .checked_add(1)
            .ok_or(ReputationError::ArithmeticOverflow)?;
        apply_outcome_to_summary(&mut summary, new_outcome, 0)?;
        summary.last_updated_at = now;

        let total_count = storage::get_total_record_count(&env)
            .checked_add(1)
            .ok_or(ReputationError::ArithmeticOverflow)?;

        let replacement = ReputationRecord {
            record_id: new_record_id.clone(),
            agent_id: original.agent_id.clone(),
            counterparty_id: original.counterparty_id.clone(),
            source_type: original.source_type,
            source_id: original.source_id.clone(),
            outcome: new_outcome,
            evidence_hash: new_evidence_hash.clone(),
            amount: original.amount,
            issuer: issuer.clone(),
            created_at: now,
            ledger,
            schema_version: RECORD_SCHEMA_VERSION,
            superseded_by: None,
        };

        storage::put_record(&env, &replacement);
        storage::put_agent_record_index(&env, &original.agent_id, index, &new_record_id);
        storage::put_agent_summary(&env, &summary);
        storage::set_total_record_count(&env, total_count);

        ReputationRecordSuperseded {
            original_record_id,
            new_record_id,
            agent_id: original.agent_id.clone(),
            new_outcome,
            new_evidence_hash,
            issuer,
        }
        .publish(&env);

        AgentReputationUpdated {
            agent_id: original.agent_id,
            total_records: summary.total_records,
            completions: summary.completions,
            settlements: summary.settlements,
            disputes: summary.disputes,
            total_settled_amount: summary.total_settled_amount,
        }
        .publish(&env);

        Ok(replacement)
    }

    pub fn get_record(
        env: Env,
        record_id: BytesN<32>,
    ) -> Result<ReputationRecord, ReputationError> {
        storage::get_record(&env, &record_id).ok_or(ReputationError::RecordNotFound)
    }

    pub fn get_agent_reputation(env: Env, agent_id: BytesN<32>) -> AgentReputationSummary {
        storage::get_agent_summary(&env, &agent_id)
    }

    /// Bounded pagination over an agent's immutable reputation history (`1 <= limit <= 50`).
    pub fn get_agent_history(
        env: Env,
        agent_id: BytesN<32>,
        offset: u32,
        limit: u32,
    ) -> Result<Vec<ReputationRecord>, ReputationError> {
        if limit == 0 || limit > MAX_PAGE_LIMIT {
            return Err(ReputationError::InvalidPagination);
        }
        let summary = storage::get_agent_summary(&env, &agent_id);
        let mut out = Vec::new(&env);
        if offset >= summary.total_records {
            return Ok(out);
        }
        let end = offset.saturating_add(limit).min(summary.total_records);
        for idx in offset..end {
            if let Some(rec_id) = storage::get_agent_record_index(&env, &agent_id, idx) {
                if let Some(rec) = storage::get_record(&env, &rec_id) {
                    out.push_back(rec);
                }
            }
        }
        Ok(out)
    }

    pub fn get_total_record_count(env: Env) -> u64 {
        storage::get_total_record_count(&env)
    }

    pub fn has_source_record(
        env: Env,
        agent_id: BytesN<32>,
        source_type: ReputationSourceType,
        source_id: BytesN<32>,
    ) -> bool {
        storage::has_source_used(&env, &agent_id, source_type, &source_id)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use soroban_sdk::testutils::Address as _;
    use soroban_sdk::Env;

    fn b32(env: &Env, byte: u8) -> BytesN<32> {
        BytesN::from_array(env, &[byte; 32])
    }

    fn setup() -> (Env, ReputationRegistryClient<'static>, Address, Address) {
        let env = Env::default();
        env.mock_all_auths();
        let id = env.register(ReputationRegistry, ());
        let client = ReputationRegistryClient::new(&env, &id);
        let admin = Address::generate(&env);
        let issuer = Address::generate(&env);
        client.initialize(&admin);
        client.register_issuer(&issuer, &ALL_SOURCES_MASK);
        (env, client, admin, issuer)
    }

    #[test]
    fn test_version_and_initialize_once() {
        let (env, client, admin, _) = setup();
        assert_eq!(client.version(), 1);
        assert_eq!(client.get_admin(), admin);
        let second = client.try_initialize(&Address::generate(&env));
        assert_eq!(second, Err(Ok(ReputationError::AlreadyInitialized)));
    }

    #[test]
    fn test_issuer_lifecycle_suspension_and_permanent_revocation() {
        let (env, client, _, issuer) = setup();
        let agent = b32(&env, 0x11);
        let cp = b32(&env, 0x22);

        // Suspend blocks issuance
        client.suspend_issuer(&issuer);
        let res = client.try_record_completion(
            &issuer,
            &b32(&env, 0x01),
            &agent,
            &cp,
            &b32(&env, 0xA1),
            &b32(&env, 0xE1),
            &10_000_000,
        );
        assert_eq!(res, Err(Ok(ReputationError::IssuerNotActive)));

        // Re-registering suspended issuer with Escrow-only mask succeeds
        let escrow_only = ReputationSourceType::EscrowAgreement.permission_bit();
        client.register_issuer(&issuer, &escrow_only);

        // PaymentSettlement rejected for Escrow-only issuer
        let wrong_src = client.try_record_payment_settlement(
            &issuer,
            &b32(&env, 0x02),
            &agent,
            &cp,
            &b32(&env, 0xB1),
            &b32(&env, 0xE2),
            &5_000_000,
        );
        assert_eq!(
            wrong_src,
            Err(Ok(ReputationError::IssuerNotPermittedForSource))
        );

        // Permanent revocation cannot be reversed
        client.revoke_issuer(&issuer);
        let reactivate = client.try_register_issuer(&issuer, &ALL_SOURCES_MASK);
        assert_eq!(reactivate, Err(Ok(ReputationError::IssuerRevoked)));

        let after_revoke = client.try_record_completion(
            &issuer,
            &b32(&env, 0x03),
            &agent,
            &cp,
            &b32(&env, 0xA2),
            &b32(&env, 0xE3),
            &10_000_000,
        );
        assert_eq!(after_revoke, Err(Ok(ReputationError::IssuerRevoked)));
    }

    #[test]
    fn test_completion_payment_dispute_refund_and_pagination() {
        let (env, client, _, issuer) = setup();
        let provider = b32(&env, 0x11);
        let buyer = b32(&env, 0x22);

        client.record_completion(
            &issuer,
            &b32(&env, 0x01),
            &provider,
            &buyer,
            &b32(&env, 0xA1),
            &b32(&env, 0xE1),
            &10_000_000,
        );
        client.record_payment_settlement(
            &issuer,
            &b32(&env, 0x02),
            &provider,
            &buyer,
            &b32(&env, 0xB1),
            &b32(&env, 0xE2),
            &5_000_000,
        );
        client.record_dispute_outcome(
            &issuer,
            &b32(&env, 0x03),
            &provider,
            &buyer,
            &b32(&env, 0xA2),
            &ReputationOutcome::ResolvedForProvider,
            &b32(&env, 0xE3),
        );
        client.record_refund(
            &issuer,
            &b32(&env, 0x04),
            &provider,
            &buyer,
            &b32(&env, 0xA3),
            &b32(&env, 0xE4),
            &2_000_000,
        );

        let summary = client.get_agent_reputation(&provider);
        assert_eq!(summary.total_records, 4);
        assert_eq!(summary.completions, 1);
        assert_eq!(summary.settlements, 1);
        assert_eq!(summary.resolved_for_provider, 1);
        assert_eq!(summary.refunds, 1);
        assert_eq!(summary.total_settled_amount, 15_000_000);
        assert_eq!(client.get_total_record_count(), 4);

        let page1 = client.get_agent_history(&provider, &0, &2);
        assert_eq!(page1.len(), 2);
        let page2 = client.get_agent_history(&provider, &2, &10);
        assert_eq!(page2.len(), 2);

        assert_eq!(
            client.try_get_agent_history(&provider, &0, &0),
            Err(Ok(ReputationError::InvalidPagination))
        );
        assert_eq!(
            client.try_get_agent_history(&provider, &0, &51),
            Err(Ok(ReputationError::InvalidPagination))
        );
    }

    #[test]
    fn test_anti_manipulation_self_rating_duplicates_and_immutability() {
        let (env, client, _, issuer) = setup();
        let agent = b32(&env, 0x11);
        let cp = b32(&env, 0x22);

        // Self-rating forbidden
        let self_rate = client.try_record_completion(
            &issuer,
            &b32(&env, 0x01),
            &agent,
            &agent,
            &b32(&env, 0xA1),
            &b32(&env, 0xE1),
            &1_000_000,
        );
        assert_eq!(self_rate, Err(Ok(ReputationError::SelfRatingForbidden)));

        // Negative amount forbidden
        let neg_amt = client.try_record_completion(
            &issuer,
            &b32(&env, 0x02),
            &agent,
            &cp,
            &b32(&env, 0xA1),
            &b32(&env, 0xE1),
            &-1,
        );
        assert_eq!(neg_amt, Err(Ok(ReputationError::InvalidInput)));

        // Valid insert
        client.record_completion(
            &issuer,
            &b32(&env, 0x10),
            &agent,
            &cp,
            &b32(&env, 0xA1),
            &b32(&env, 0xE1),
            &1_000_000,
        );

        // Duplicate record_id rejected
        let dup_id = client.try_record_completion(
            &issuer,
            &b32(&env, 0x10),
            &agent,
            &cp,
            &b32(&env, 0xA9),
            &b32(&env, 0xE9),
            &1_000_000,
        );
        assert_eq!(dup_id, Err(Ok(ReputationError::RecordAlreadyExists)));

        // Duplicate (agent, source_type, source_id) rejected even with new record_id
        let dup_src = client.try_record_completion(
            &issuer,
            &b32(&env, 0x11),
            &agent,
            &cp,
            &b32(&env, 0xA1),
            &b32(&env, 0xE9),
            &1_000_000,
        );
        assert_eq!(dup_src, Err(Ok(ReputationError::DuplicateSourceRecord)));

        // Authorized superseding preserves original record immutably
        client.supersede_record(
            &issuer,
            &b32(&env, 0x10),
            &b32(&env, 0x12),
            &ReputationOutcome::ResolvedForBuyer,
            &b32(&env, 0xF1),
        );
        let original = client.get_record(&b32(&env, 0x10));
        assert_eq!(original.outcome, ReputationOutcome::Completed);
        assert_eq!(original.superseded_by, Some(b32(&env, 0x12)));

        // Double supersede rejected
        let dbl_sup = client.try_supersede_record(
            &issuer,
            &b32(&env, 0x10),
            &b32(&env, 0x13),
            &ReputationOutcome::Failed,
            &b32(&env, 0xF2),
        );
        assert_eq!(dbl_sup, Err(Ok(ReputationError::AlreadySuperseded)));
    }

    #[test]
    fn test_unregistered_issuer_rejected() {
        let (env, client, _, _) = setup();
        let rogue = Address::generate(&env);
        let res = client.try_record_completion(
            &rogue,
            &b32(&env, 0x01),
            &b32(&env, 0x11),
            &b32(&env, 0x22),
            &b32(&env, 0xA1),
            &b32(&env, 0xE1),
            &100,
        );
        assert_eq!(res, Err(Ok(ReputationError::IssuerNotFound)));
    }

    #[test]
    #[should_panic]
    fn test_unauthorized_issuer_call_without_auth_panics() {
        let env = Env::default();
        let id = env.register(ReputationRegistry, ());
        let client = ReputationRegistryClient::new(&env, &id);
        let admin = Address::generate(&env);
        // No mock_all_auths -> initialize must panic on require_auth()
        client.initialize(&admin);
    }
}
