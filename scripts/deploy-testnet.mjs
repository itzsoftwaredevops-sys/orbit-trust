#!/usr/bin/env node
/**
 * ORBIT TRUST — Reproducible Stellar Testnet Deployment & Initialization Script
 *
 * Deploys AgentRegistry, PolicyManager, and TrustEscrow to Stellar Testnet in
 * dependency-aware order, initializes admin & cross-contract spender authority,
 * independently verifies all transaction hashes against Soroban RPC, and writes
 * public metadata to deployments/testnet/deployment-manifest.json.
 *
 * Secrets are read ONLY from Stellar CLI's local keystore (`stellar keys secret`)
 * and NEVER logged or written to disk.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  Address,
  KeypairTestnetSigner,
  OrbitStellarClient,
  nativeToScVal,
} from '../packages/stellar-client/dist/index.js';

const DEPLOYER_IDENTITY = process.env.STELLAR_DEPLOYER_IDENTITY || 'orbit-deployer';
const REPO_ROOT = process.cwd();
const WASM_DIR = resolve(REPO_ROOT, 'target/wasm32v1-none/release');
const MANIFEST_PATH = resolve(REPO_ROOT, 'deployments/testnet/deployment-manifest.json');

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function getGitHead() {
  return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
}

function getIdentitySecret(name) {
  return execFileSync('stellar', ['keys', 'secret', name], { encoding: 'utf8' }).trim();
}

function getIdentityPublic(name) {
  return execFileSync('stellar', ['keys', 'address', name], { encoding: 'utf8' }).trim();
}

function deployAndCaptureTx(wasmPath, identityName) {
  const res = spawnSync(
    'stellar',
    [
      'contract',
      'deploy',
      '--wasm',
      wasmPath,
      '--source-account',
      identityName,
      '--network',
      'testnet',
    ],
    { encoding: 'utf8' }
  );

  if (res.status !== 0) {
    throw new Error(
      `stellar contract deploy failed (exit ${res.status}):\n${res.stderr}\n${res.stdout}`
    );
  }

  const combined = `${res.stderr ?? ''}\n${res.stdout ?? ''}`;
  const contractId = (res.stdout ?? '').trim().split(/\r?\n/).pop().trim();
  const txMatches = [
    ...combined.matchAll(/Signing transaction:\s*([0-9a-f]{64})/gi),
  ].map((m) => m[1].toLowerCase());
  const deployTxHash = txMatches.length > 0 ? txMatches[txMatches.length - 1] : null;

  if (!/^C[A-Z2-7]{55}$/.test(contractId)) {
    throw new Error(`Failed to parse contract ID from stellar output:\n${combined}`);
  }
  return { contractId, deployTxHash };
}

async function main() {
  const client = new OrbitStellarClient();
  const health = await client.getHealth();
  const network = await client.getNetwork();
  if (health.status !== 'healthy') {
    throw new Error(`Testnet RPC unhealthy: ${JSON.stringify(health)}`);
  }

  const deployerPublicKey = getIdentityPublic(DEPLOYER_IDENTITY);
  const deployerSigner = new KeypairTestnetSigner(getIdentitySecret(DEPLOYER_IDENTITY));
  const sourceCommit = getGitHead();

  const contractsToDeploy = [
    { name: 'AgentRegistry', key: 'agentRegistry', wasm: 'agent_registry.wasm' },
    { name: 'PolicyManager', key: 'policyManager', wasm: 'policy_manager.wasm' },
    { name: 'TrustEscrow', key: 'trustEscrow', wasm: 'trust_escrow.wasm' },
  ];

  const deployed = {};

  for (const item of contractsToDeploy) {
    const wasmPath = resolve(WASM_DIR, item.wasm);
    const wasmSha256 = sha256File(wasmPath);

    let contractId;
    let deployTxHash;
    if (item.key === 'agentRegistry' && process.env.EXISTING_AGENT_REGISTRY_ID) {
      contractId = process.env.EXISTING_AGENT_REGISTRY_ID;
      deployTxHash = process.env.EXISTING_AGENT_REGISTRY_TX || null;
      console.log(`\nReusing just-deployed ${item.name} (${contractId})...`);
    } else {
      console.log(`\nDeploying ${item.name} (${item.wasm}, sha256=${wasmSha256})...`);
      ({ contractId, deployTxHash } = deployAndCaptureTx(wasmPath, DEPLOYER_IDENTITY));
    }

    let deployLedger = null;
    let deployTimestamp = new Date().toISOString();
    let deployVerified = false;
    if (deployTxHash) {
      const verified = await client.verifyTransaction(deployTxHash);
      deployVerified = verified.status === 'SUCCESS';
      deployLedger = verified.ledger ?? null;
      if (verified.createdAt) {
        deployTimestamp = new Date(verified.createdAt * 1000).toISOString();
      }
    }

    // Initialize contract with deployerPublicKey as admin via OrbitStellarClient
    console.log(`Initializing ${item.name} (${contractId}) with admin=${deployerPublicKey}...`);
    const initTx = await client.invokeContractWrite({
      contractId,
      method: 'initialize',
      args: [Address.fromString(deployerPublicKey).toScVal()],
      signer: deployerSigner,
    });

    const initVerified = await client.verifyTransaction(initTx.hash);
    const onChainVersion = await client.invokeContractRead({
      contractId,
      method: 'version',
      sourcePublicKey: deployerPublicKey,
    });

    deployed[item.key] = {
      contractName: item.name,
      wasmFile: item.wasm,
      wasmSha256,
      deployerPublicKey,
      adminPublicKey: deployerPublicKey,
      network: 'testnet',
      networkPassphrase: network.passphrase,
      contractId,
      contractExplorerUrl: `${client.config.explorerBaseUrl}/contract/${contractId}`,
      deploymentTxHash: deployTxHash,
      deploymentTxExplorerUrl: deployTxHash ? client.getExplorerTxUrl(deployTxHash) : null,
      deploymentLedger: deployLedger ?? initTx.ledger,
      deploymentTimestamp: deployTimestamp,
      deploymentVerified: deployVerified || initVerified.status === 'SUCCESS',
      initializationTxHash: initTx.hash,
      initializationTxExplorerUrl: initTx.explorerUrl,
      initializationLedger: initTx.ledger,
      initializationStatus: initVerified.status,
      verifiedVersion: Number(onChainVersion),
    };

    console.log(
      `✅ ${item.name}: ${contractId} (initTx=${initTx.hash}, ledger=${initTx.ledger}, version=${onChainVersion})`
    );
  }

  // Cross-contract wiring: authorize TrustEscrow as spender on PolicyManager
  console.log('\nAuthorizing TrustEscrow as PolicyManager spender...');
  const authSpenderTx = await client.invokeContractWrite({
    contractId: deployed.policyManager.contractId,
    method: 'set_authorized_spender',
    args: [
      Address.fromString(deployed.trustEscrow.contractId).toScVal(),
      nativeToScVal(true, { type: 'bool' }),
    ],
    signer: deployerSigner,
  });
  const authSpenderVerified = await client.verifyTransaction(authSpenderTx.hash);

  const manifest = {
    protocol: 'ORBIT TRUST',
    phase: 'Phase 2',
    generatedAt: new Date().toISOString(),
    sourceCommit,
    network: {
      name: 'testnet',
      passphrase: network.passphrase,
      rpcUrl: client.config.rpcUrl,
      protocolVersion: network.protocolVersion,
      nativeXlmSacContractId: client.getNativeAssetContractId(),
    },
    deployerPublicKey,
    deploymentOrder: ['AgentRegistry', 'PolicyManager', 'TrustEscrow'],
    contracts: deployed,
    crossContractConfiguration: {
      policyManagerAuthorizedSpender: {
        policyManagerContractId: deployed.policyManager.contractId,
        authorizedSpenderContractId: deployed.trustEscrow.contractId,
        txHash: authSpenderTx.hash,
        ledger: authSpenderTx.ledger,
        status: authSpenderVerified.status,
        explorerUrl: authSpenderTx.explorerUrl,
      },
    },
    deferredContracts: {
      ProofVerifier: 'Deferred to Phase 5 (scaffold only, not deployed)',
      ReputationRegistry: 'Deferred to Phase 7 (scaffold only, not deployed)',
    },
  };

  mkdirSync(resolve(REPO_ROOT, 'deployments/testnet'), { recursive: true });
  writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`\n✅ Wrote deployment manifest to ${MANIFEST_PATH}`);
}

main().catch((err) => {
  console.error('Deployment failed:', err);
  process.exit(1);
});
