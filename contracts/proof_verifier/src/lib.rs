#![no_std]

pub mod errors;
pub mod events;
pub mod storage;
pub mod types;

use soroban_sdk::crypto::bn254::{Bn254Fr, Bn254G1Affine, Bn254G2Affine};
use soroban_sdk::{contract, contractimpl, Address, Bytes, BytesN, Env, Vec};

use crate::errors::ProofError;
use crate::events::{CircuitRegistered, CircuitRevoked, ProofVerified};
use crate::types::{
    Groth16Proof, Groth16VerifyingKey, ProofType, VerificationRecord, MAX_MESSAGE_BYTES,
    MAX_ML_DSA_CONTEXT_BYTES, MAX_ZK_PUBLIC_INPUTS,
};

fn is_zero_bytes32(value: &BytesN<32>) -> bool {
    value.to_array().iter().all(|b| *b == 0)
}

fn persist_verified_record(
    env: &Env,
    proof_id: BytesN<32>,
    proof_type: ProofType,
    agent_id: BytesN<32>,
    agreement_id: BytesN<32>,
    statement_hash: BytesN<32>,
) -> Result<VerificationRecord, ProofError> {
    let ledger = env.ledger().sequence();
    let now = env.ledger().timestamp();

    let record = VerificationRecord {
        proof_id: proof_id.clone(),
        proof_type,
        agent_id: agent_id.clone(),
        agreement_id: agreement_id.clone(),
        statement_hash: statement_hash.clone(),
        verified: true,
        verified_ledger: ledger,
        verified_at: now,
    };

    let next_count = storage::get_verification_count(env)
        .checked_add(1)
        .ok_or(ProofError::ArithmeticOverflow)?;
    storage::set_verification_count(env, next_count);
    storage::put_verification(env, &record);
    storage::extend_instance_ttl(env);

    ProofVerified {
        proof_id,
        agent_id,
        agreement_id,
        proof_type,
        statement_hash,
        verified_ledger: ledger,
    }
    .publish(env);

    Ok(record)
}

#[contract]
pub struct ProofVerifier;

#[contractimpl]
impl ProofVerifier {
    pub fn version(_env: Env) -> u32 {
        1
    }

    /// Initializes the ProofVerifier administrator once.
    pub fn initialize(env: Env, admin: Address) -> Result<(), ProofError> {
        if storage::has_admin(&env) {
            return Err(ProofError::AlreadyInitialized);
        }
        admin.require_auth();
        storage::set_admin(&env, &admin);
        storage::set_verification_count(&env, 0);
        Ok(())
    }

    pub fn get_admin(env: Env) -> Result<Address, ProofError> {
        storage::get_admin(&env).ok_or(ProofError::NotInitialized)
    }

    pub fn get_verification_count(env: Env) -> u64 {
        storage::get_verification_count(&env)
    }

    /// Registers a Groth16 BN254 verification key for a named circuit. Admin only.
    pub fn register_circuit(
        env: Env,
        circuit_id: BytesN<32>,
        alpha_g1: BytesN<64>,
        beta_g2: BytesN<128>,
        gamma_g2: BytesN<128>,
        delta_g2: BytesN<128>,
        ic: Vec<BytesN<64>>,
    ) -> Result<Groth16VerifyingKey, ProofError> {
        let admin = storage::get_admin(&env).ok_or(ProofError::NotInitialized)?;
        admin.require_auth();

        if is_zero_bytes32(&circuit_id) {
            return Err(ProofError::InvalidInput);
        }
        if storage::has_circuit(&env, &circuit_id) {
            return Err(ProofError::CircuitAlreadyExists);
        }
        // ic must contain at least IC[0] and at most 1 + MAX_ZK_PUBLIC_INPUTS elements
        if ic.is_empty() || ic.len() > MAX_ZK_PUBLIC_INPUTS + 1 {
            return Err(ProofError::InvalidPublicInputsCount);
        }

        let public_inputs_count = ic.len() - 1;
        let vk = Groth16VerifyingKey {
            alpha_g1,
            beta_g2,
            gamma_g2,
            delta_g2,
            ic,
            revoked: false,
            registered_ledger: env.ledger().sequence(),
        };

        storage::put_circuit(&env, &circuit_id, &vk);
        storage::extend_instance_ttl(&env);

        CircuitRegistered {
            circuit_id,
            admin,
            public_inputs_count,
        }
        .publish(&env);

        Ok(vk)
    }

    /// Permanently revokes a registered ZK circuit. Admin only.
    pub fn revoke_circuit(env: Env, circuit_id: BytesN<32>) -> Result<(), ProofError> {
        let admin = storage::get_admin(&env).ok_or(ProofError::NotInitialized)?;
        admin.require_auth();

        let mut vk = storage::get_circuit(&env, &circuit_id).ok_or(ProofError::CircuitNotFound)?;
        if vk.revoked {
            return Err(ProofError::CircuitRevoked);
        }
        vk.revoked = true;
        storage::put_circuit(&env, &circuit_id, &vk);
        storage::extend_instance_ttl(&env);

        CircuitRevoked { circuit_id, admin }.publish(&env);
        Ok(())
    }

    /// Verifies an Ed25519 signature natively on-chain via Stellar Protocol 30 host function
    /// and records a replay-protected verification record bound to `(agent_id, agreement_id)`.
    pub fn verify_ed25519(
        env: Env,
        proof_id: BytesN<32>,
        agent_id: BytesN<32>,
        agreement_id: BytesN<32>,
        public_key: BytesN<32>,
        message: Bytes,
        signature: BytesN<64>,
    ) -> Result<VerificationRecord, ProofError> {
        if is_zero_bytes32(&proof_id)
            || is_zero_bytes32(&agent_id)
            || is_zero_bytes32(&agreement_id)
            || message.is_empty()
        {
            return Err(ProofError::InvalidInput);
        }
        if message.len() > MAX_MESSAGE_BYTES {
            return Err(ProofError::InputTooLarge);
        }
        if storage::has_verification(&env, &proof_id) {
            return Err(ProofError::ProofAlreadyExists);
        }

        // Native Soroban Ed25519 verification host function (traps if invalid)
        env.crypto()
            .ed25519_verify(&public_key, &message, &signature);

        let statement_hash = env.crypto().sha256(&message).to_bytes();
        persist_verified_record(
            &env,
            proof_id,
            ProofType::Ed25519,
            agent_id,
            agreement_id,
            statement_hash,
        )
    }

    /// Verifies a NIST FIPS 204 ML-DSA-44 post-quantum signature natively on-chain via
    /// Stellar Protocol 30's `ml_dsa_44_verify` host function.
    #[allow(clippy::too_many_arguments)]
    pub fn verify_ml_dsa_44(
        env: Env,
        proof_id: BytesN<32>,
        agent_id: BytesN<32>,
        agreement_id: BytesN<32>,
        public_key: BytesN<1312>,
        message: Bytes,
        signature: BytesN<2420>,
        context: Bytes,
    ) -> Result<VerificationRecord, ProofError> {
        if is_zero_bytes32(&proof_id)
            || is_zero_bytes32(&agent_id)
            || is_zero_bytes32(&agreement_id)
            || message.is_empty()
        {
            return Err(ProofError::InvalidInput);
        }
        if message.len() > MAX_MESSAGE_BYTES || context.len() > MAX_ML_DSA_CONTEXT_BYTES {
            return Err(ProofError::InputTooLarge);
        }
        if storage::has_verification(&env, &proof_id) {
            return Err(ProofError::ProofAlreadyExists);
        }

        // Native Stellar Protocol 30 NIST FIPS 204 ML-DSA-44 host function (traps if invalid)
        env.crypto()
            .ml_dsa_44_verify(&public_key, &message, &signature, &context);

        let statement_hash = env.crypto().sha256(&message).to_bytes();
        persist_verified_record(
            &env,
            proof_id,
            ProofType::MlDsa44,
            agent_id,
            agreement_id,
            statement_hash,
        )
    }

    /// Verifies a Groth16 Zero-Knowledge Proof over BN254 natively on-chain via
    /// Stellar Protocol 30's `env.crypto().bn254()` pairing check host functions.
    ///
    /// Pairing equation verified:
    ///   e(-A, B) * e(alpha, beta) * e(vk_x, gamma) * e(C, delta) == 1
    /// where vk_x = IC[0] + sum_i(public_inputs[i] * IC[i + 1]).
    pub fn verify_groth16_bn254(
        env: Env,
        proof_id: BytesN<32>,
        circuit_id: BytesN<32>,
        agent_id: BytesN<32>,
        agreement_id: BytesN<32>,
        proof: Groth16Proof,
        public_inputs: Vec<BytesN<32>>,
    ) -> Result<VerificationRecord, ProofError> {
        if is_zero_bytes32(&proof_id)
            || is_zero_bytes32(&circuit_id)
            || is_zero_bytes32(&agent_id)
            || is_zero_bytes32(&agreement_id)
        {
            return Err(ProofError::InvalidInput);
        }
        if storage::has_verification(&env, &proof_id) {
            return Err(ProofError::ProofAlreadyExists);
        }

        let vk = storage::get_circuit(&env, &circuit_id).ok_or(ProofError::CircuitNotFound)?;
        if vk.revoked {
            return Err(ProofError::CircuitRevoked);
        }
        if vk.ic.len() != public_inputs.len() + 1 {
            return Err(ProofError::InvalidPublicInputsCount);
        }

        let bn254 = env.crypto().bn254();

        // Compute vk_x = IC[0] + MSM(IC[1..], public_inputs)
        let ic0 = Bn254G1Affine::from_bytes(vk.ic.get(0).ok_or(ProofError::InvalidInput)?);
        let vk_x = if public_inputs.is_empty() {
            ic0
        } else {
            let mut g1_points: Vec<Bn254G1Affine> = Vec::new(&env);
            let mut scalars: Vec<Bn254Fr> = Vec::new(&env);
            for i in 0..public_inputs.len() {
                let pt = Bn254G1Affine::from_bytes(
                    vk.ic
                        .get(i + 1)
                        .ok_or(ProofError::InvalidPublicInputsCount)?,
                );
                let sc = Bn254Fr::from_bytes(
                    public_inputs
                        .get(i)
                        .ok_or(ProofError::InvalidPublicInputsCount)?,
                );
                g1_points.push_back(pt);
                scalars.push_back(sc);
            }
            let msm = bn254.g1_msm(g1_points, scalars);
            bn254.g1_add(&ic0, &msm)
        };

        let neg_a = -Bn254G1Affine::from_bytes(proof.a);
        let alpha = Bn254G1Affine::from_bytes(vk.alpha_g1);
        let c_pt = Bn254G1Affine::from_bytes(proof.c);

        let b_pt = Bn254G2Affine::from_bytes(proof.b);
        let beta = Bn254G2Affine::from_bytes(vk.beta_g2);
        let gamma = Bn254G2Affine::from_bytes(vk.gamma_g2);
        let delta = Bn254G2Affine::from_bytes(vk.delta_g2);

        let mut vp1: Vec<Bn254G1Affine> = Vec::new(&env);
        vp1.push_back(neg_a);
        vp1.push_back(alpha);
        vp1.push_back(vk_x);
        vp1.push_back(c_pt);

        let mut vp2: Vec<Bn254G2Affine> = Vec::new(&env);
        vp2.push_back(b_pt);
        vp2.push_back(beta);
        vp2.push_back(gamma);
        vp2.push_back(delta);

        let ok = bn254.pairing_check(vp1, vp2);
        if !ok {
            return Err(ProofError::InvalidZkProof);
        }

        // Bind statement hash deterministically to circuit_id || public_inputs
        let mut stmt_bytes = Bytes::new(&env);
        stmt_bytes.append(&Bytes::from_slice(&env, &circuit_id.to_array()));
        for i in 0..public_inputs.len() {
            if let Some(inp) = public_inputs.get(i) {
                stmt_bytes.append(&Bytes::from_slice(&env, &inp.to_array()));
            }
        }
        let statement_hash = env.crypto().sha256(&stmt_bytes).to_bytes();

        persist_verified_record(
            &env,
            proof_id,
            ProofType::Groth16Bn254,
            agent_id,
            agreement_id,
            statement_hash,
        )
    }

    pub fn get_circuit(
        env: Env,
        circuit_id: BytesN<32>,
    ) -> Result<Groth16VerifyingKey, ProofError> {
        storage::get_circuit(&env, &circuit_id).ok_or(ProofError::CircuitNotFound)
    }

    pub fn get_verification(
        env: Env,
        proof_id: BytesN<32>,
    ) -> Result<VerificationRecord, ProofError> {
        storage::get_verification(&env, &proof_id).ok_or(ProofError::ProofNotFound)
    }

    pub fn is_verified(env: Env, proof_id: BytesN<32>) -> bool {
        matches!(
            storage::get_verification(&env, &proof_id),
            Some(record) if record.verified
        )
    }
}

#[cfg(test)]
mod tests;
