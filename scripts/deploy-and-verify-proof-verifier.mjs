#!/usr/bin/env node
/**
 * ORBIT TRUST — Phase 5 ProofVerifier Testnet Deployment & Live On-Chain Verification
 *
 * Deploys ONLY the new ProofVerifier contract (preserving Phase 2 contracts verbatim),
 * initializes admin, registers the Groth16 BN254 spending-limit circuit, and verifies
 * real Ed25519, NIST FIPS 204 ML-DSA-44, and Groth16 BN254 ZK proofs live on Stellar Testnet.
 */
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Address,
  KeypairTestnetSigner,
  OrbitStellarClient,
  nativeToScVal,
  xdr,
} from '../packages/stellar-client/dist/index.js';

const REPO_ROOT = process.cwd();
const WASM_PATH = resolve(REPO_ROOT, 'target/wasm32v1-none/release/proof_verifier.wasm');
const VECTORS_PATH = resolve(REPO_ROOT, 'deployments/testnet/phase5-crypto-vectors.json');
const MANIFEST_PATH = resolve(REPO_ROOT, 'deployments/testnet/deployment-manifest.json');
const EVIDENCE_PATH = resolve(REPO_ROOT, 'deployments/testnet/proof-verifier-evidence.json');
const DEPLOYER = 'orbit-deployer';

function bytesScVal(hex) {
  return nativeToScVal(Buffer.from(hex, 'hex'), { type: 'bytes' });
}

function getSecret(name) {
  return execFileSync('stellar', ['keys', 'secret', name], { encoding: 'utf8' }).trim();
}

function getPublic(name) {
  return execFileSync('stellar', ['keys', 'address', name], { encoding: 'utf8' }).trim();
}

function deployProofVerifier() {
  const res = spawnSync(
    'stellar',
    [
      'contract',
      'deploy',
      '--wasm',
      WASM_PATH,
      '--source-account',
      DEPLOYER,
      '--network',
      'testnet',
    ],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) {
    throw new Error(`stellar contract deploy failed:\n${res.stderr}\n${res.stdout}`);
  }
  const combined = `${res.stderr ?? ''}\n${res.stdout ?? ''}`;
  const contractId = (res.stdout ?? '').trim().split(/\r?\n/).pop().trim();
  const txMatches = [...combined.matchAll(/Signing transaction:\s*([0-9a-f]{64})/gi)].map((m) =>
    m[1].toLowerCase()
  );
  const deployTxHash = txMatches.length > 0 ? txMatches[txMatches.length - 1] : null;
  if (!/^C[A-Z2-7]{55}$/.test(contractId)) {
    throw new Error(`Could not parse ProofVerifier contract ID:\n${combined}`);
  }
  return { contractId, deployTxHash };
}

async function expectRejection(label, fn) {
  try {
    await fn();
  } catch (err) {
    return {
      scenario: label,
      rejectedAsExpected: true,
      errorCode: err?.code ?? 'ERROR',
      message: err instanceof Error ? err.message : String(err),
    };
  }
  throw new Error(`Expected "${label}" to be rejected on-chain!`);
}

async function main() {
  const client = new OrbitStellarClient();
  const vectors = JSON.parse(readFileSync(VECTORS_PATH, 'utf8'));
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const wasmSha256 = createHash('sha256').update(readFileSync(WASM_PATH)).digest('hex');

  const deployerPub = getPublic(DEPLOYER);
  const deployerSigner = new KeypairTestnetSigner(getSecret(DEPLOYER));

  console.log(`Deploying ProofVerifier (sha256=${wasmSha256})...`);
  const { contractId, deployTxHash } = deployProofVerifier();
  const deployVerified = deployTxHash ? await client.verifyTransaction(deployTxHash) : null;
  console.log(`✅ ProofVerifier deployed: ${contractId} (tx=${deployTxHash})`);

  // 1. Initialize ProofVerifier
  const initTx = await client.invokeContractWrite({
    contractId,
    method: 'initialize',
    args: [Address.fromString(deployerPub).toScVal()],
    signer: deployerSigner,
  });
  assert.equal((await client.verifyTransaction(initTx.hash)).status, 'SUCCESS');
  console.log(`✅ initialize: ${initTx.hash} (ledger ${initTx.ledger})`);

  const agentIdHex = randomBytes(32).toString('hex');
  const agreementIdHex = randomBytes(32).toString('hex');

  // 2. Live On-Chain Ed25519 Verification
  const edProofId = randomBytes(32).toString('hex');
  const edTx = await client.invokeContractWrite({
    contractId,
    method: 'verify_ed25519',
    args: [
      bytesScVal(edProofId),
      bytesScVal(agentIdHex),
      bytesScVal(agreementIdHex),
      bytesScVal(vectors.ed25519.publicKeyHex),
      bytesScVal(vectors.ed25519.messageHex),
      bytesScVal(vectors.ed25519.signatureHex),
    ],
    signer: deployerSigner,
  });
  assert.equal((await client.verifyTransaction(edTx.hash)).status, 'SUCCESS');
  console.log(`✅ verify_ed25519: ${edTx.hash} (ledger ${edTx.ledger})`);

  // 3. Live On-Chain NIST FIPS 204 ML-DSA-44 Post-Quantum Verification!
  const mlProofId = randomBytes(32).toString('hex');
  const mlTx = await client.invokeContractWrite({
    contractId,
    method: 'verify_ml_dsa_44',
    args: [
      bytesScVal(mlProofId),
      bytesScVal(agentIdHex),
      bytesScVal(agreementIdHex),
      bytesScVal(vectors.mlDsa44.publicKeyHex),
      bytesScVal(vectors.mlDsa44.messageHex),
      bytesScVal(vectors.mlDsa44.signatureHex),
      bytesScVal(vectors.mlDsa44.contextHex),
    ],
    signer: deployerSigner,
  });
  assert.equal((await client.verifyTransaction(mlTx.hash)).status, 'SUCCESS');
  console.log(`✅ verify_ml_dsa_44 (NIST FIPS 204): ${mlTx.hash} (ledger ${mlTx.ledger})`);

  // 4. Register Groth16 BN254 Spending-Limit Circuit VK on-chain
  const circuitIdHex = createHash('sha256')
    .update(vectors.groth16Bn254.circuitIdName)
    .digest('hex');
  const vk = vectors.groth16Bn254.verifyingKey;
  const registerCircuitTx = await client.invokeContractWrite({
    contractId,
    method: 'register_circuit',
    args: [
      bytesScVal(circuitIdHex),
      bytesScVal(vk.alphaG1Hex),
      bytesScVal(vk.betaG2Hex),
      bytesScVal(vk.gammaG2Hex),
      bytesScVal(vk.deltaG2Hex),
      xdr.ScVal.scvVec(vk.icHex.map((h) => bytesScVal(h))),
    ],
    signer: deployerSigner,
  });
  assert.equal((await client.verifyTransaction(registerCircuitTx.hash)).status, 'SUCCESS');
  console.log(`✅ register_circuit (Groth16 BN254): ${registerCircuitTx.hash} (ledger ${registerCircuitTx.ledger})`);

  // 5. Live On-Chain Groth16 BN254 Zero-Knowledge Proof Verification!
  const zkProofId = randomBytes(32).toString('hex');
  const proofStruct = xdr.ScVal.scvMap([
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('a'), val: bytesScVal(vectors.groth16Bn254.proof.aHex) }),
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('b'), val: bytesScVal(vectors.groth16Bn254.proof.bHex) }),
    new xdr.ScMapEntry({ key: xdr.ScVal.scvSymbol('c'), val: bytesScVal(vectors.groth16Bn254.proof.cHex) }),
  ]);
  const pubInputsVec = xdr.ScVal.scvVec(
    vectors.groth16Bn254.publicInputsHex.map((h) => bytesScVal(h))
  );

  const zkTx = await client.invokeContractWrite({
    contractId,
    method: 'verify_groth16_bn254',
    args: [
      bytesScVal(zkProofId),
      bytesScVal(circuitIdHex),
      bytesScVal(agentIdHex),
      bytesScVal(agreementIdHex),
      proofStruct,
      pubInputsVec,
    ],
    signer: deployerSigner,
  });
  assert.equal((await client.verifyTransaction(zkTx.hash)).status, 'SUCCESS');
  console.log(`✅ verify_groth16_bn254 (REAL ON-CHAIN ZK): ${zkTx.hash} (ledger ${zkTx.ledger})`);

  // Verify on-chain count == 3
  const count = await client.invokeContractRead({
    contractId,
    method: 'get_verification_count',
    sourcePublicKey: deployerPub,
  });
  assert.equal(Number(count), 3);

  // 6. Negative On-Chain Rejections on Live Stellar Testnet RPC
  const negativeChecks = [];

  // Tampered ZK public input -> #411 InvalidZkProof
  const tamperedInputs = [...vectors.groth16Bn254.publicInputsHex];
  tamperedInputs[0] = '00'.repeat(31) + '01';
  negativeChecks.push(
    await expectRejection('ProofVerifier.verify_groth16_bn254 (tampered public input)', () =>
      client.invokeContractRead({
        contractId,
        method: 'verify_groth16_bn254',
        args: [
          bytesScVal(randomBytes(32).toString('hex')),
          bytesScVal(circuitIdHex),
          bytesScVal(agentIdHex),
          bytesScVal(agreementIdHex),
          proofStruct,
          xdr.ScVal.scvVec(tamperedInputs.map((h) => bytesScVal(h))),
        ],
        sourcePublicKey: deployerPub,
      })
    )
  );

  // Duplicate proof_id replay -> #403 ProofAlreadyExists
  negativeChecks.push(
    await expectRejection('ProofVerifier.verify_groth16_bn254 (duplicate proof_id replay)', () =>
      client.invokeContractRead({
        contractId,
        method: 'verify_groth16_bn254',
        args: [
          bytesScVal(zkProofId),
          bytesScVal(circuitIdHex),
          bytesScVal(agentIdHex),
          bytesScVal(agreementIdHex),
          proofStruct,
          pubInputsVec,
        ],
        sourcePublicKey: deployerPub,
      })
    )
  );

  // Tampered ML-DSA-44 signature byte -> host trap
  const badMlSig = Buffer.from(vectors.mlDsa44.signatureHex, 'hex');
  badMlSig[0] ^= 0xff;
  negativeChecks.push(
    await expectRejection('ProofVerifier.verify_ml_dsa_44 (tampered signature byte)', () =>
      client.invokeContractRead({
        contractId,
        method: 'verify_ml_dsa_44',
        args: [
          bytesScVal(randomBytes(32).toString('hex')),
          bytesScVal(agentIdHex),
          bytesScVal(agreementIdHex),
          bytesScVal(vectors.mlDsa44.publicKeyHex),
          bytesScVal(vectors.mlDsa44.messageHex),
          nativeToScVal(badMlSig, { type: 'bytes' }),
          bytesScVal(vectors.mlDsa44.contextHex),
        ],
        sourcePublicKey: deployerPub,
      })
    )
  );

  // Update deployment-manifest.json preserving Phase 2 entries verbatim
  manifest.contracts.proofVerifier = {
    contractName: 'ProofVerifier',
    wasmFile: 'proof_verifier.wasm',
    wasmSha256,
    deployerPublicKey: deployerPub,
    adminPublicKey: deployerPub,
    network: 'testnet',
    networkPassphrase: manifest.network.passphrase,
    contractId,
    contractExplorerUrl: `${client.config.explorerBaseUrl}/contract/${contractId}`,
    deploymentTxHash: deployTxHash,
    deploymentTxExplorerUrl: deployTxHash ? client.getExplorerTxUrl(deployTxHash) : null,
    deploymentLedger: deployVerified?.ledger ?? initTx.ledger,
    deploymentTimestamp: new Date().toISOString(),
    deploymentVerified: true,
    initializationTxHash: initTx.hash,
    initializationTxExplorerUrl: initTx.explorerUrl,
    initializationLedger: initTx.ledger,
    initializationStatus: 'SUCCESS',
    verifiedVersion: 1,
  };
  delete manifest.deferredContracts.ProofVerifier;
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  const evidence = {
    protocol: 'ORBIT TRUST',
    phase: 'Phase 5 — ProofVerifier Live Testnet Verification',
    executedAt: new Date().toISOString(),
    network: 'testnet',
    contractId,
    wasmSha256,
    circuitIdHex,
    onChainVerifications: {
      deploy: { txHash: deployTxHash, ledger: deployVerified?.ledger ?? null },
      initialize: { txHash: initTx.hash, ledger: initTx.ledger, explorerUrl: initTx.explorerUrl },
      ed25519: { proofId: edProofId, txHash: edTx.hash, ledger: edTx.ledger, explorerUrl: edTx.explorerUrl },
      mlDsa44: { proofId: mlProofId, txHash: mlTx.hash, ledger: mlTx.ledger, explorerUrl: mlTx.explorerUrl },
      registerCircuit: {
        circuitIdHex,
        txHash: registerCircuitTx.hash,
        ledger: registerCircuitTx.ledger,
        explorerUrl: registerCircuitTx.explorerUrl,
      },
      groth16Bn254: { proofId: zkProofId, txHash: zkTx.hash, ledger: zkTx.ledger, explorerUrl: zkTx.explorerUrl },
    },
    onChainVerificationCount: Number(count),
    negativeChecks,
  };
  writeFileSync(EVIDENCE_PATH, JSON.stringify(evidence, null, 2) + '\n', 'utf8');
  console.log(`\n✅ Phase 5 Live Testnet Verification PASSED! Evidence written to ${EVIDENCE_PATH}`);
}

main().catch((err) => {
  console.error('Phase 5 Testnet verification failed:', err);
  process.exit(1);
});
