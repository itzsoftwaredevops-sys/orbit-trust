extern crate std;

use std::time::Instant;
use std::vec::Vec as StdVec;

use ark_bn254::{Bn254, Fq, Fr, G1Affine, G2Affine};
use ark_ec::AffineRepr;
use ark_ff::{BigInteger, PrimeField};
use ark_groth16::Groth16;
use ark_relations::lc;
use ark_relations::r1cs::{ConstraintSynthesizer, ConstraintSystemRef, SynthesisError, Variable};
use ark_snark::SNARK;
use ark_std::rand::rngs::StdRng;
use ark_std::rand::SeedableRng;
use ed25519_dalek::{Signer as EdSigner, SigningKey};
use ml_dsa::{ExpandedSigningKey, MlDsa44};
use soroban_sdk::testutils::Address as _;
use soroban_sdk::{Address, Bytes, BytesN, Env, Vec};

use crate::errors::ProofError;
use crate::types::{Groth16Proof, ProofType};
use crate::{ProofVerifier, ProofVerifierClient};

fn bytes32(env: &Env, byte: u8) -> BytesN<32> {
    BytesN::from_array(env, &[byte; 32])
}

fn fq_to_be_bytes(fq: &Fq) -> [u8; 32] {
    let mut out = [0u8; 32];
    let be = fq.into_bigint().to_bytes_be();
    let offset = 32 - be.len();
    out[offset..].copy_from_slice(&be);
    out
}

fn fr_to_be_bytes(fr: &Fr) -> [u8; 32] {
    let mut out = [0u8; 32];
    let be = fr.into_bigint().to_bytes_be();
    let offset = 32 - be.len();
    out[offset..].copy_from_slice(&be);
    out
}

fn g1_to_soroban_bytes(env: &Env, p: &G1Affine) -> BytesN<64> {
    let mut out = [0u8; 64];
    if !p.is_zero() {
        out[0..32].copy_from_slice(&fq_to_be_bytes(&p.x));
        out[32..64].copy_from_slice(&fq_to_be_bytes(&p.y));
    }
    BytesN::from_array(env, &out)
}

fn g2_to_soroban_bytes(env: &Env, p: &G2Affine) -> BytesN<128> {
    let mut out = [0u8; 128];
    if !p.is_zero() {
        // Soroban BN254 G2 format: be(X.c1) || be(X.c0) || be(Y.c1) || be(Y.c0)
        out[0..32].copy_from_slice(&fq_to_be_bytes(&p.x.c1));
        out[32..64].copy_from_slice(&fq_to_be_bytes(&p.x.c0));
        out[64..96].copy_from_slice(&fq_to_be_bytes(&p.y.c1));
        out[96..128].copy_from_slice(&fq_to_be_bytes(&p.y.c0));
    }
    BytesN::from_array(env, &out)
}

/// Real R1CS Zero-Knowledge Circuit proving:
///   1. 0 <= tx_amount <= spending_limit (via 64-bit binary range proof on slack = spending_limit - tx_amount)
///   2. policy_commitment == spending_limit + blinding_factor * 2^64 + agent_binding * 7
///   3. Publicly binds tx_amount, policy_commitment, agent_binding, and agreement_binding
///      while keeping `spending_limit` and `blinding_factor` strictly private.
#[derive(Clone)]
struct SpendingLimitCircuit {
    // Public inputs
    pub tx_amount: Option<u64>,
    pub policy_commitment: Option<Fr>,
    pub agent_binding: Option<Fr>,
    pub agreement_binding: Option<Fr>,
    // Private witness
    pub spending_limit: Option<u64>,
    pub blinding_factor: Option<Fr>,
}

fn compute_policy_commitment(spending_limit: u64, blinding_factor: Fr, agent_binding: Fr) -> Fr {
    let two_pow_64 = Fr::from(1u128 << 64);
    Fr::from(spending_limit) + blinding_factor * two_pow_64 + agent_binding * Fr::from(7u64)
}

impl ConstraintSynthesizer<Fr> for SpendingLimitCircuit {
    fn generate_constraints(self, cs: ConstraintSystemRef<Fr>) -> Result<(), SynthesisError> {
        let tx_amount_var = cs.new_input_variable(|| {
            self.tx_amount
                .map(Fr::from)
                .ok_or(SynthesisError::AssignmentMissing)
        })?;
        let policy_commit_var = cs.new_input_variable(|| {
            self.policy_commitment
                .ok_or(SynthesisError::AssignmentMissing)
        })?;
        let agent_bind_var =
            cs.new_input_variable(|| self.agent_binding.ok_or(SynthesisError::AssignmentMissing))?;
        let agreement_bind_var = cs.new_input_variable(|| {
            self.agreement_binding
                .ok_or(SynthesisError::AssignmentMissing)
        })?;

        let limit_var = cs.new_witness_variable(|| {
            self.spending_limit
                .map(Fr::from)
                .ok_or(SynthesisError::AssignmentMissing)
        })?;
        let blind_var = cs.new_witness_variable(|| {
            self.blinding_factor
                .ok_or(SynthesisError::AssignmentMissing)
        })?;

        // Constraint 1: policy_commitment == spending_limit + blinding_factor * 2^64 + agent_binding * 7
        let two_pow_64 = Fr::from(1u128 << 64);
        cs.enforce_constraint(
            lc!() + limit_var + (two_pow_64, blind_var) + (Fr::from(7u64), agent_bind_var),
            lc!() + Variable::One,
            lc!() + policy_commit_var,
        )?;

        // Constraint 2: Non-trivial binding of agreement_binding into constraint system
        let bind_sq_var = cs.new_witness_variable(|| {
            let a = self
                .agreement_binding
                .ok_or(SynthesisError::AssignmentMissing)?;
            Ok(a * a)
        })?;
        cs.enforce_constraint(
            lc!() + agreement_bind_var,
            lc!() + agreement_bind_var,
            lc!() + bind_sq_var,
        )?;

        // Constraint 3: 64-bit range proof on slack = spending_limit - tx_amount
        // Proves 0 <= tx_amount <= spending_limit without revealing spending_limit.
        let slack_val = match (self.spending_limit, self.tx_amount) {
            (Some(l), Some(t)) => l.checked_sub(t),
            _ => None,
        };

        let mut bit_sum_lc = lc!();
        let mut coeff = Fr::from(1u64);
        for i in 0..64 {
            let bit_var = cs.new_witness_variable(|| {
                let s = slack_val.ok_or(SynthesisError::AssignmentMissing)?;
                Ok(Fr::from((s >> i) & 1))
            })?;
            // Booleanity: bit * (1 - bit) == 0
            cs.enforce_constraint(lc!() + bit_var, lc!() + Variable::One - bit_var, lc!())?;
            bit_sum_lc += (coeff, bit_var);
            coeff += coeff;
        }

        // Reconstruction: sum(bit_i * 2^i) == spending_limit - tx_amount
        cs.enforce_constraint(
            bit_sum_lc,
            lc!() + Variable::One,
            lc!() + limit_var - tx_amount_var,
        )?;

        Ok(())
    }
}

fn setup_contract() -> (Env, ProofVerifierClient<'static>, Address) {
    let env = Env::default();
    env.mock_all_auths();
    let contract_id = env.register(ProofVerifier, ());
    let client = ProofVerifierClient::new(&env, &contract_id);
    let admin = Address::generate(&env);
    client.initialize(&admin);
    (env, client, admin)
}

#[test]
fn test_version_and_initialize_once() {
    let (env, client, admin) = setup_contract();
    assert_eq!(client.version(), 1);
    assert_eq!(client.get_admin(), admin);
    assert_eq!(client.get_verification_count(), 0);
    assert_eq!(
        client
            .try_initialize(&Address::generate(&env))
            .unwrap_err()
            .unwrap(),
        ProofError::AlreadyInitialized
    );
}

#[test]
fn test_on_chain_ed25519_verification_and_replay_protection() {
    let (env, client, _admin) = setup_contract();
    let signing_key = SigningKey::from_bytes(&[42u8; 32]);
    let verifying_key = signing_key.verifying_key();
    let msg_slice = b"orbit-trust:evidence:agreement-001";
    let sig = signing_key.sign(msg_slice);

    let proof_id = bytes32(&env, 1);
    let agent_id = bytes32(&env, 2);
    let agreement_id = bytes32(&env, 3);
    let pk = BytesN::from_array(&env, &verifying_key.to_bytes());
    let message = Bytes::from_slice(&env, msg_slice);
    let signature = BytesN::from_array(&env, &sig.to_bytes());

    let rec = client.verify_ed25519(
        &proof_id,
        &agent_id,
        &agreement_id,
        &pk,
        &message,
        &signature,
    );
    assert!(rec.verified);
    assert_eq!(rec.proof_type, ProofType::Ed25519);
    assert!(client.is_verified(&proof_id));
    assert_eq!(client.get_verification_count(), 1);

    // Duplicate proof_id rejected
    assert_eq!(
        client
            .try_verify_ed25519(
                &proof_id,
                &agent_id,
                &agreement_id,
                &pk,
                &message,
                &signature
            )
            .unwrap_err()
            .unwrap(),
        ProofError::ProofAlreadyExists
    );
}

#[test]
#[should_panic]
fn test_on_chain_ed25519_rejects_tampered_message() {
    let (env, client, _admin) = setup_contract();
    let signing_key = SigningKey::from_bytes(&[42u8; 32]);
    let sig = signing_key.sign(b"original-message");
    let pk = BytesN::from_array(&env, &signing_key.verifying_key().to_bytes());
    let tampered_msg = Bytes::from_slice(&env, b"tampered-message");
    let signature = BytesN::from_array(&env, &sig.to_bytes());

    client.verify_ed25519(
        &bytes32(&env, 10),
        &bytes32(&env, 2),
        &bytes32(&env, 3),
        &pk,
        &tampered_msg,
        &signature,
    );
}

#[test]
fn test_on_chain_ml_dsa_44_verification_and_replay_protection() {
    let (env, client, _admin) = setup_contract();
    let seed = [7u8; 32];
    let sk = ExpandedSigningKey::<MlDsa44>::from_seed(&seed.into());
    let msg_slice = b"orbit-trust:pq-evidence:agreement-001";
    let ctx_slice = b"orbit-trust-v1";

    let t0 = Instant::now();
    let sig = sk
        .sign_deterministic(msg_slice, ctx_slice)
        .expect("ml-dsa-44 sign");
    let _sign_us = t0.elapsed().as_micros();

    let pk_encoded = sk.verifying_key().encode();
    let sig_encoded = sig.encode();
    assert_eq!(pk_encoded.len(), 1312);
    assert_eq!(sig_encoded.len(), 2420);

    let mut pk_arr = [0u8; 1312];
    pk_arr.copy_from_slice(&pk_encoded);
    let mut sig_arr = [0u8; 2420];
    sig_arr.copy_from_slice(&sig_encoded);

    let proof_id = bytes32(&env, 20);
    let agent_id = bytes32(&env, 21);
    let agreement_id = bytes32(&env, 22);
    let pk = BytesN::from_array(&env, &pk_arr);
    let message = Bytes::from_slice(&env, msg_slice);
    let signature = BytesN::from_array(&env, &sig_arr);
    let context = Bytes::from_slice(&env, ctx_slice);

    let rec = client.verify_ml_dsa_44(
        &proof_id,
        &agent_id,
        &agreement_id,
        &pk,
        &message,
        &signature,
        &context,
    );
    assert!(rec.verified);
    assert_eq!(rec.proof_type, ProofType::MlDsa44);
    assert!(client.is_verified(&proof_id));

    // Oversized context (>255 bytes) rejected cleanly with InputTooLarge
    let big_ctx = Bytes::from_slice(&env, &[b'x'; 256]);
    assert_eq!(
        client
            .try_verify_ml_dsa_44(
                &bytes32(&env, 25),
                &agent_id,
                &agreement_id,
                &pk,
                &message,
                &signature,
                &big_ctx
            )
            .unwrap_err()
            .unwrap(),
        ProofError::InputTooLarge
    );

    // Duplicate proof_id rejected
    assert_eq!(
        client
            .try_verify_ml_dsa_44(
                &proof_id,
                &agent_id,
                &agreement_id,
                &pk,
                &message,
                &signature,
                &context
            )
            .unwrap_err()
            .unwrap(),
        ProofError::ProofAlreadyExists
    );
}

#[test]
#[should_panic]
fn test_on_chain_ml_dsa_44_rejects_modified_signature() {
    let (env, client, _admin) = setup_contract();
    let sk = ExpandedSigningKey::<MlDsa44>::from_seed(&[9u8; 32].into());
    let msg_slice = b"orbit-trust:pq-evidence";
    let ctx_slice = b"orbit-trust-v1";
    let sig = sk
        .sign_deterministic(msg_slice, ctx_slice)
        .expect("ml-dsa-44 sign");

    let mut pk_arr = [0u8; 1312];
    pk_arr.copy_from_slice(&sk.verifying_key().encode());
    let mut sig_arr = [0u8; 2420];
    sig_arr.copy_from_slice(&sig.encode());
    sig_arr[10] ^= 0xff; // tamper signature byte

    client.verify_ml_dsa_44(
        &bytes32(&env, 29),
        &bytes32(&env, 21),
        &bytes32(&env, 22),
        &BytesN::from_array(&env, &pk_arr),
        &Bytes::from_slice(&env, msg_slice),
        &BytesN::from_array(&env, &sig_arr),
        &Bytes::from_slice(&env, ctx_slice),
    );
}

#[test]
fn test_on_chain_groth16_bn254_spending_limit_zk_proof_and_adversarial_rejections() {
    let (env, client, _admin) = setup_contract();
    let mut rng = StdRng::seed_from_u64(20_260_501);

    // 1. Trusted Setup (deterministic test seed — documented in ZK_SYSTEM_SELECTION.md)
    let empty_circuit = SpendingLimitCircuit {
        tx_amount: None,
        policy_commitment: None,
        agent_binding: None,
        agreement_binding: None,
        spending_limit: None,
        blinding_factor: None,
    };
    let (pk, vk) =
        Groth16::<Bn254>::circuit_specific_setup(empty_circuit, &mut rng).expect("groth16 setup");

    // 2. Register circuit verifying key on-chain
    let circuit_id = bytes32(&env, 50);
    let mut ic_vec: Vec<BytesN<64>> = Vec::new(&env);
    for pt in &vk.gamma_abc_g1 {
        ic_vec.push_back(g1_to_soroban_bytes(&env, pt));
    }
    client.register_circuit(
        &circuit_id,
        &g1_to_soroban_bytes(&env, &vk.alpha_g1),
        &g2_to_soroban_bytes(&env, &vk.beta_g2),
        &g2_to_soroban_bytes(&env, &vk.gamma_g2),
        &g2_to_soroban_bytes(&env, &vk.delta_g2),
        &ic_vec,
    );

    // 3. Prove: tx_amount = 10_000_000 (1 XLM) <= hidden spending_limit = 20_000_000 (2 XLM)
    let tx_amount: u64 = 10_000_000;
    let spending_limit: u64 = 20_000_000;
    let blinding_factor = Fr::from(9876543210123456789u128);
    let agent_binding = Fr::from(111111u64);
    let agreement_binding = Fr::from(222222u64);
    let policy_commitment =
        compute_policy_commitment(spending_limit, blinding_factor, agent_binding);

    let circuit = SpendingLimitCircuit {
        tx_amount: Some(tx_amount),
        policy_commitment: Some(policy_commitment),
        agent_binding: Some(agent_binding),
        agreement_binding: Some(agreement_binding),
        spending_limit: Some(spending_limit),
        blinding_factor: Some(blinding_factor),
    };
    let proof = Groth16::<Bn254>::create_random_proof_with_reduction(circuit, &pk, &mut rng)
        .expect("groth16 prove");

    let soroban_proof = Groth16Proof {
        a: g1_to_soroban_bytes(&env, &proof.a),
        b: g2_to_soroban_bytes(&env, &proof.b),
        c: g1_to_soroban_bytes(&env, &proof.c),
    };

    let mut public_inputs: Vec<BytesN<32>> = Vec::new(&env);
    public_inputs.push_back(BytesN::from_array(
        &env,
        &fr_to_be_bytes(&Fr::from(tx_amount)),
    ));
    public_inputs.push_back(BytesN::from_array(
        &env,
        &fr_to_be_bytes(&policy_commitment),
    ));
    public_inputs.push_back(BytesN::from_array(&env, &fr_to_be_bytes(&agent_binding)));
    public_inputs.push_back(BytesN::from_array(
        &env,
        &fr_to_be_bytes(&agreement_binding),
    ));

    let proof_id = bytes32(&env, 60);
    let agent_id = bytes32(&env, 61);
    let agreement_id = bytes32(&env, 62);

    // 4. Verify Groth16 proof ON-CHAIN via Soroban BN254 pairing check!
    let rec = client.verify_groth16_bn254(
        &proof_id,
        &circuit_id,
        &agent_id,
        &agreement_id,
        &soroban_proof,
        &public_inputs,
    );
    assert!(rec.verified);
    assert_eq!(rec.proof_type, ProofType::Groth16Bn254);
    assert!(client.is_verified(&proof_id));

    // 5. Adversarial: modified public input (tx_amount altered to 15_000_000) -> InvalidZkProof & NO state write!
    let mut bad_inputs: Vec<BytesN<32>> = Vec::new(&env);
    bad_inputs.push_back(BytesN::from_array(
        &env,
        &fr_to_be_bytes(&Fr::from(15_000_000u64)),
    ));
    bad_inputs.push_back(BytesN::from_array(
        &env,
        &fr_to_be_bytes(&policy_commitment),
    ));
    bad_inputs.push_back(BytesN::from_array(&env, &fr_to_be_bytes(&agent_binding)));
    bad_inputs.push_back(BytesN::from_array(
        &env,
        &fr_to_be_bytes(&agreement_binding),
    ));

    let bad_proof_id = bytes32(&env, 63);
    assert_eq!(
        client
            .try_verify_groth16_bn254(
                &bad_proof_id,
                &circuit_id,
                &agent_id,
                &agreement_id,
                &soroban_proof,
                &bad_inputs
            )
            .unwrap_err()
            .unwrap(),
        ProofError::InvalidZkProof
    );
    assert!(!client.is_verified(&bad_proof_id));

    // 6. Adversarial: replay same proof_id -> ProofAlreadyExists
    assert_eq!(
        client
            .try_verify_groth16_bn254(
                &proof_id,
                &circuit_id,
                &agent_id,
                &agreement_id,
                &soroban_proof,
                &public_inputs
            )
            .unwrap_err()
            .unwrap(),
        ProofError::ProofAlreadyExists
    );

    // 7. Adversarial: revoked circuit blocks verification
    client.revoke_circuit(&circuit_id);
    assert_eq!(
        client
            .try_verify_groth16_bn254(
                &bytes32(&env, 64),
                &circuit_id,
                &agent_id,
                &agreement_id,
                &soroban_proof,
                &public_inputs
            )
            .unwrap_err()
            .unwrap(),
        ProofError::CircuitRevoked
    );

    // 8. Export public vectors (ZERO private witnesses/keys) if ORBIT_EXPORT_VECTORS=1
    if std::env::var("ORBIT_EXPORT_VECTORS").as_deref() == Ok("1") {
        let ed_sk = SigningKey::from_bytes(&[42u8; 32]);
        let ed_msg = b"orbit-trust:phase5:ed25519-live-vector";
        let ed_t0 = Instant::now();
        let ed_sig = ed_sk.sign(ed_msg);
        let ed_sign_us = ed_t0.elapsed().as_micros();

        let ml_sk = ExpandedSigningKey::<MlDsa44>::from_seed(&[7u8; 32].into());
        let ml_msg = b"orbit-trust:phase5:ml-dsa-44-live-vector";
        let ml_ctx = b"orbit-trust-v1";
        let ml_t0 = Instant::now();
        let ml_sig = ml_sk
            .sign_deterministic(ml_msg, ml_ctx)
            .expect("ml-dsa sign");
        let ml_sign_us = ml_t0.elapsed().as_micros();

        let ic_hex: StdVec<std::string::String> = vk
            .gamma_abc_g1
            .iter()
            .map(|pt| hex::encode(g1_to_soroban_bytes(&env, pt).to_array()))
            .collect();

        let pub_inputs_hex: StdVec<std::string::String> = [
            fr_to_be_bytes(&Fr::from(tx_amount)),
            fr_to_be_bytes(&policy_commitment),
            fr_to_be_bytes(&agent_binding),
            fr_to_be_bytes(&agreement_binding),
        ]
        .iter()
        .map(hex::encode)
        .collect();

        let out = serde_json::json!({
            "schemaVersion": "1.0.0",
            "note": "Public cryptographic test vectors only. Zero private keys or secret witnesses.",
            "ed25519": {
                "algorithm": "Ed25519",
                "publicKeyHex": hex::encode(ed_sk.verifying_key().to_bytes()),
                "messageHex": hex::encode(ed_msg),
                "signatureHex": hex::encode(ed_sig.to_bytes()),
                "publicKeyBytes": 32,
                "signatureBytes": 64,
                "hostSignMicros": ed_sign_us
            },
            "mlDsa44": {
                "algorithm": "ML-DSA-44",
                "standard": "NIST FIPS 204",
                "publicKeyHex": hex::encode(ml_sk.verifying_key().encode()),
                "messageHex": hex::encode(ml_msg),
                "contextHex": hex::encode(ml_ctx),
                "signatureHex": hex::encode(ml_sig.encode()),
                "publicKeyBytes": 1312,
                "signatureBytes": 2420,
                "hostSignMicros": ml_sign_us
            },
            "groth16Bn254": {
                "system": "Groth16",
                "curve": "BN254",
                "circuitIdName": "policy-limit-groth16-bn254-v1",
                "statement": "0 <= txAmount <= spendingLimit (with spendingLimit & blindingFactor kept private)",
                "verifyingKey": {
                    "alphaG1Hex": hex::encode(g1_to_soroban_bytes(&env, &vk.alpha_g1).to_array()),
                    "betaG2Hex": hex::encode(g2_to_soroban_bytes(&env, &vk.beta_g2).to_array()),
                    "gammaG2Hex": hex::encode(g2_to_soroban_bytes(&env, &vk.gamma_g2).to_array()),
                    "deltaG2Hex": hex::encode(g2_to_soroban_bytes(&env, &vk.delta_g2).to_array()),
                    "icHex": ic_hex
                },
                "proof": {
                    "aHex": hex::encode(g1_to_soroban_bytes(&env, &proof.a).to_array()),
                    "bHex": hex::encode(g2_to_soroban_bytes(&env, &proof.b).to_array()),
                    "cHex": hex::encode(g1_to_soroban_bytes(&env, &proof.c).to_array()),
                    "proofBytes": 256
                },
                "publicInputsHex": pub_inputs_hex,
                "publicInputDescriptions": [
                    "txAmount = 10000000 stroops (1 XLM)",
                    "policyCommitment = hidden spendingLimit + blindingFactor*2^64 + agentBinding*7",
                    "agentBinding = 111111",
                    "agreementBinding = 222222"
                ]
            }
        });
        let target_path =
            std::path::Path::new("../../deployments/testnet/phase5-crypto-vectors.json");
        std::fs::write(
            target_path,
            serde_json::to_string_pretty(&out).unwrap() + "\n",
        )
        .expect("write phase5-crypto-vectors.json");
    }
}
