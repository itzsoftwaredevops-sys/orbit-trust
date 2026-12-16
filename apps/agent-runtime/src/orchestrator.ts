import { randomBytes, randomUUID } from 'node:crypto';
import { computeKeyCommitment, sha256Hex } from '@orbit-trust/crypto';
import { LocalEvidenceStore } from '@orbit-trust/evidence-service';
import {
  Address,
  KeypairTestnetSigner,
  OrbitStellarClient,
  nativeToScVal,
  xdr,
} from '@orbit-trust/stellar-client';
import { ResearchBot } from './buyer-agent.js';
import { DataAgent } from './provider-agent.js';
import type {
  AgentIdentityRecord,
  AutonomousWorkflowResult,
  ServiceProposal,
  WorkflowTraceStep,
} from './types.js';

function bytes32ScVal(hex: string) {
  return nativeToScVal(Buffer.from(hex, 'hex'), { type: 'bytes' });
}

export interface RunAutonomousWorkflowParams {
  contracts: {
    agentRegistry: string;
    policyManager: string;
    trustEscrow: string;
  };
  buyerSecretKey: string;
  providerSecretKey: string;
  arbitratorPublicKey: string;
  topic?: string;
  evidenceDir?: string;
}

/**
 * Executes the complete live Stellar Testnet ResearchBot <-> DataAgent workflow
 * across AgentRegistry, PolicyManager, LocalEvidenceStore (Ed25519), and TrustEscrow.
 */
export async function runAutonomousEscrowWorkflow(
  params: RunAutonomousWorkflowParams
): Promise<AutonomousWorkflowResult> {
  const correlationId = randomUUID();
  const client = new OrbitStellarClient();
  const xlmSac = client.getNativeAssetContractId();
  const evidenceStore = new LocalEvidenceStore(params.evidenceDir);

  const buyerSigner = new KeypairTestnetSigner(params.buyerSecretKey);
  const providerSigner = new KeypairTestnetSigner(params.providerSecretKey);
  const buyerPub = await buyerSigner.getPublicKey();
  const providerPub = await providerSigner.getPublicKey();

  const steps: WorkflowTraceStep[] = [];
  const pushStep = (s: Omit<WorkflowTraceStep, 'correlationId' | 'timestamp'>) => {
    steps.push({ ...s, correlationId, timestamp: new Date().toISOString() });
  };

  // 1. Register ResearchBot (Buyer) & DataAgent (Provider) on AgentRegistry
  const buyerAgentIdHex = randomBytes(32).toString('hex');
  const providerAgentIdHex = randomBytes(32).toString('hex');
  const buyerKeyCommitment = computeKeyCommitment(buyerPub);
  const providerKeyCommitment = computeKeyCommitment(providerPub);

  const buyerRegTx = await client.invokeContractWrite({
    contractId: params.contracts.agentRegistry,
    method: 'register_agent',
    args: [
      bytes32ScVal(buyerAgentIdHex),
      Address.fromString(buyerPub).toScVal(),
      bytes32ScVal(buyerKeyCommitment),
      nativeToScVal('https://orbit-trust.io/agents/research-bot.json', { type: 'string' }),
      bytes32ScVal(sha256Hex('research-bot-metadata-v1')),
    ],
    signer: buyerSigner,
  });
  pushStep({
    step: 'register_buyer_agent',
    stage: 'IDENTITY',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: buyerRegTx.hash,
    ledger: buyerRegTx.ledger,
    explorerUrl: buyerRegTx.explorerUrl,
  });

  const providerRegTx = await client.invokeContractWrite({
    contractId: params.contracts.agentRegistry,
    method: 'register_agent',
    args: [
      bytes32ScVal(providerAgentIdHex),
      Address.fromString(providerPub).toScVal(),
      bytes32ScVal(providerKeyCommitment),
      nativeToScVal('https://orbit-trust.io/agents/data-agent.json', { type: 'string' }),
      bytes32ScVal(sha256Hex('data-agent-metadata-v1')),
    ],
    signer: providerSigner,
  });
  pushStep({
    step: 'register_provider_agent',
    stage: 'IDENTITY',
    actor: 'DataAgent',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: providerRegTx.hash,
    ledger: providerRegTx.ledger,
    explorerUrl: providerRegTx.explorerUrl,
  });

  // Independently resolve & verify Provider identity from on-chain AgentRegistry
  const providerVerifiedOnChain = await client.invokeContractRead<boolean>({
    contractId: params.contracts.agentRegistry,
    method: 'verify_agent',
    args: [
      bytes32ScVal(providerAgentIdHex),
      Address.fromString(providerPub).toScVal(),
      bytes32ScVal(providerKeyCommitment),
    ],
    sourcePublicKey: buyerPub,
  });
  if (!providerVerifiedOnChain) {
    throw new Error('DataAgent failed on-chain AgentRegistry.verify_agent check');
  }

  const buyerIdentity: AgentIdentityRecord = {
    name: 'ResearchBot',
    role: 'BUYER',
    agentIdHex: buyerAgentIdHex,
    ownerPublicKey: buyerPub,
    keyCommitmentHex: buyerKeyCommitment,
    keyVersion: 1,
    metadataUri: 'https://orbit-trust.io/agents/research-bot.json',
    registrationTxHash: buyerRegTx.hash,
    registrationLedger: buyerRegTx.ledger,
  };
  const providerIdentity: AgentIdentityRecord = {
    name: 'DataAgent',
    role: 'PROVIDER',
    agentIdHex: providerAgentIdHex,
    ownerPublicKey: providerPub,
    keyCommitmentHex: providerKeyCommitment,
    keyVersion: 1,
    metadataUri: 'https://orbit-trust.io/agents/data-agent.json',
    registrationTxHash: providerRegTx.hash,
    registrationLedger: providerRegTx.ledger,
  };

  const researchBot = new ResearchBot(buyerIdentity);
  const dataAgent = new DataAgent({
    identity: providerIdentity,
    assetContractId: xlmSac,
    signingSecretKey: params.providerSecretKey,
    evidenceStore,
    priceStroops: '10000000', // 1 XLM
  });

  // 2. Create Buyer Demonstration Policy on PolicyManager (max 2 XLM/tx, 5 XLM cumulative)
  const policyIdHex = randomBytes(32).toString('hex');
  const nowSec = Math.floor(Date.now() / 1000);
  const validFromSec = nowSec - 60;
  const expiresAtSec = nowSec + 3600;
  const maxPerTx = 20_000_000n; // 2 XLM
  const maxCumulative = 50_000_000n; // 5 XLM

  const createPolicyTx = await client.invokeContractWrite({
    contractId: params.contracts.policyManager,
    method: 'create_policy',
    args: [
      bytes32ScVal(policyIdHex),
      bytes32ScVal(buyerAgentIdHex),
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(xlmSac).toScVal(),
      nativeToScVal(maxPerTx, { type: 'i128' }),
      nativeToScVal(maxCumulative, { type: 'i128' }),
      xdr.ScVal.scvVec([Address.fromString(providerPub).toScVal()]),
      nativeToScVal(BigInt(validFromSec), { type: 'u64' }),
      nativeToScVal(BigInt(expiresAtSec), { type: 'u64' }),
    ],
    signer: buyerSigner,
  });
  pushStep({
    step: 'create_buyer_policy',
    stage: 'POLICY',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: createPolicyTx.hash,
    ledger: createPolicyTx.ledger,
    explorerUrl: createPolicyTx.explorerUrl,
  });

  // 3. Discovery, Proposal, Off-Chain Preflight + On-Chain Policy Authorization
  const capability = dataAgent.getCapabilities()[0];
  const agreementIdHex = randomBytes(32).toString('hex');
  const taskId = `task-${agreementIdHex.slice(0, 12)}`;
  const proposal: ServiceProposal = {
    taskId,
    agreementIdHex,
    topic: params.topic ?? 'Stellar Protocol 30 Autonomous Escrow Benchmark',
    capabilityId: capability.capabilityId,
    priceStroops: BigInt(capability.priceStroops),
    assetContractId: capability.assetContractId,
    deadlineSec: nowSec + 3600,
  };

  const preflight = researchBot.evaluateQuote(
    {
      policyIdHex,
      agentIdHex: buyerAgentIdHex,
      status: 'ACTIVE',
      allowedAsset: xlmSac,
      maxPerTx,
      maxCumulative,
      spentAmount: 0n,
      reservedAmount: 0n,
      allowedCounterparties: [providerPub],
      validFromMs: validFromSec * 1000,
      expiresAtMs: expiresAtSec * 1000,
    },
    proposal,
    providerPub
  );
  if (!preflight.allowed) {
    throw new Error(`Policy pre-flight rejected quote: ${preflight.reasons.join(',')}`);
  }

  const providerAccept = dataAgent.validateProposal(proposal);
  if (!providerAccept.accepted) {
    throw new Error(`DataAgent rejected proposal: ${providerAccept.reason}`);
  }

  const spendRequestIdHex = randomBytes(32).toString('hex');
  const authSpendTx = await client.invokeContractWrite({
    contractId: params.contracts.policyManager,
    method: 'authorize_spend',
    args: [
      bytes32ScVal(policyIdHex),
      bytes32ScVal(spendRequestIdHex),
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(xlmSac).toScVal(),
      Address.fromString(providerPub).toScVal(),
      nativeToScVal(proposal.priceStroops, { type: 'i128' }),
    ],
    signer: buyerSigner,
  });
  pushStep({
    step: 'authorize_policy_spend',
    stage: 'POLICY',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: authSpendTx.hash,
    ledger: authSpendTx.ledger,
    explorerUrl: authSpendTx.explorerUrl,
  });

  // 4. Create Agreement & Fund Escrow on TrustEscrow
  const createAgTx = await client.invokeContractWrite({
    contractId: params.contracts.trustEscrow,
    method: 'create_agreement',
    args: [
      bytes32ScVal(agreementIdHex),
      bytes32ScVal(buyerAgentIdHex),
      bytes32ScVal(providerAgentIdHex),
      Address.fromString(buyerPub).toScVal(),
      Address.fromString(providerPub).toScVal(),
      Address.fromString(params.arbitratorPublicKey).toScVal(),
      Address.fromString(xlmSac).toScVal(),
      nativeToScVal(proposal.priceStroops, { type: 'i128' }),
      bytes32ScVal(sha256Hex(proposal.topic)),
      bytes32ScVal(sha256Hex(`criteria:${capability.capabilityId}`)),
      nativeToScVal(BigInt(proposal.deadlineSec), { type: 'u64' }),
    ],
    signer: buyerSigner,
  });
  pushStep({
    step: 'create_agreement',
    stage: 'PROPOSED',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: createAgTx.hash,
    ledger: createAgTx.ledger,
    explorerUrl: createAgTx.explorerUrl,
  });

  const fundTx = await client.invokeContractWrite({
    contractId: params.contracts.trustEscrow,
    method: 'fund_escrow',
    args: [bytes32ScVal(agreementIdHex)],
    signer: buyerSigner,
  });
  pushStep({
    step: 'fund_escrow',
    stage: 'FUNDED',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: fundTx.hash,
    ledger: fundTx.ledger,
    explorerUrl: fundTx.explorerUrl,
  });

  const recordSpendTx = await client.invokeContractWrite({
    contractId: params.contracts.policyManager,
    method: 'record_spend',
    args: [bytes32ScVal(spendRequestIdHex), Address.fromString(buyerPub).toScVal()],
    signer: buyerSigner,
  });
  pushStep({
    step: 'record_policy_spend',
    stage: 'FUNDED',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: recordSpendTx.hash,
    ledger: recordSpendTx.ledger,
    explorerUrl: recordSpendTx.explorerUrl,
  });

  // 5. Provider Starts Execution, Runs Deterministic Task, Signs Evidence & Submits Commitment
  const startTx = await client.invokeContractWrite({
    contractId: params.contracts.trustEscrow,
    method: 'start_execution',
    args: [bytes32ScVal(agreementIdHex)],
    signer: providerSigner,
  });
  pushStep({
    step: 'start_execution',
    stage: 'IN_PROGRESS',
    actor: 'DataAgent',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: startTx.hash,
    ledger: startTx.ledger,
    explorerUrl: startTx.explorerUrl,
  });

  const { envelope, storageUri } = await dataAgent.executeAndSignEvidence(proposal);
  const submitEvidenceTx = await client.invokeContractWrite({
    contractId: params.contracts.trustEscrow,
    method: 'submit_evidence',
    args: [bytes32ScVal(agreementIdHex), bytes32ScVal(envelope.canonicalPayloadHash)],
    signer: providerSigner,
  });
  pushStep({
    step: 'submit_signed_evidence',
    stage: 'EVIDENCE_SUBMITTED',
    actor: 'DataAgent',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: submitEvidenceTx.hash,
    ledger: submitEvidenceTx.ledger,
    explorerUrl: submitEvidenceTx.explorerUrl,
    details: { commitmentHash: envelope.canonicalPayloadHash, storageUri },
  });

  // 6. Buyer Independently Verifies Ed25519 Signature & Bindings -> Approves -> Settles
  const storedEnvelope = await evidenceStore.get(envelope.canonicalPayloadHash);
  if (!storedEnvelope) {
    throw new Error('Failed to retrieve stored evidence envelope');
  }
  const verification = researchBot.verifyProviderEvidence(storedEnvelope, proposal, providerIdentity);
  if (!verification.valid) {
    throw new Error(`Evidence verification failed: ${verification.reasons.join(',')}`);
  }
  pushStep({
    step: 'verify_provider_evidence',
    stage: 'EVIDENCE_VERIFIED',
    actor: 'ResearchBot',
    enforcementLayer: 'CRYPTO_VERIFIER',
    status: 'OK',
    details: {
      algorithm: verification.algorithm,
      commitmentHash: verification.commitmentHash,
      verifiedAt: verification.verifiedAt,
    },
  });

  const approveTx = await client.invokeContractWrite({
    contractId: params.contracts.trustEscrow,
    method: 'approve_delivery',
    args: [bytes32ScVal(agreementIdHex), Address.fromString(buyerPub).toScVal()],
    signer: buyerSigner,
  });
  pushStep({
    step: 'approve_delivery',
    stage: 'APPROVED',
    actor: 'ResearchBot',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: approveTx.hash,
    ledger: approveTx.ledger,
    explorerUrl: approveTx.explorerUrl,
  });

  const releaseTx = await client.invokeContractWrite({
    contractId: params.contracts.trustEscrow,
    method: 'release_payment',
    args: [bytes32ScVal(agreementIdHex), Address.fromString(providerPub).toScVal()],
    signer: providerSigner,
  });
  const verifiedRelease = await client.verifyTransaction(releaseTx.hash);
  if (verifiedRelease.status !== 'SUCCESS') {
    throw new Error(`Settlement tx verification failed: ${verifiedRelease.status}`);
  }

  const finalAgreement = await client.invokeContractRead<{ released_amount: bigint }>({
    contractId: params.contracts.trustEscrow,
    method: 'get_agreement',
    args: [bytes32ScVal(agreementIdHex)],
    sourcePublicKey: buyerPub,
  });
  pushStep({
    step: 'release_payment_verified',
    stage: 'SETTLED',
    actor: 'SOROBAN_TESTNET',
    enforcementLayer: 'SOROBAN_CONTRACT',
    status: 'OK',
    txHash: releaseTx.hash,
    ledger: releaseTx.ledger,
    explorerUrl: releaseTx.explorerUrl,
    details: { releasedAmountStroops: BigInt(finalAgreement.released_amount).toString() },
  });

  return {
    correlationId,
    executedAt: new Date().toISOString(),
    network: 'testnet',
    contracts: {
      agentRegistry: params.contracts.agentRegistry,
      policyManager: params.contracts.policyManager,
      trustEscrow: params.contracts.trustEscrow,
      xlmSac,
    },
    buyer: buyerIdentity,
    provider: providerIdentity,
    capability,
    policy: {
      policyIdHex,
      maxPerTxStroops: maxPerTx.toString(),
      maxCumulativeStroops: maxCumulative.toString(),
      createTxHash: createPolicyTx.hash,
      authorizeSpendTxHash: authSpendTx.hash,
      recordSpendTxHash: recordSpendTx.hash,
    },
    agreement: {
      agreementIdHex,
      taskId,
      amountStroops: proposal.priceStroops.toString(),
      createTxHash: createAgTx.hash,
      fundTxHash: fundTx.hash,
      startTxHash: startTx.hash,
      submitEvidenceTxHash: submitEvidenceTx.hash,
      approveTxHash: approveTx.hash,
      releaseTxHash: releaseTx.hash,
      settlementLedger: releaseTx.ledger,
      settlementExplorerUrl: releaseTx.explorerUrl,
      finalOnChainReleasedAmount: BigInt(finalAgreement.released_amount).toString(),
    },
    evidence: {
      storageUri,
      commitmentHash: envelope.canonicalPayloadHash,
      algorithm: 'Ed25519',
      keyVersion: providerIdentity.keyVersion,
      envelope,
      verification,
    },
    steps,
  };
}
