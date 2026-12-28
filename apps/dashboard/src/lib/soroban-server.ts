import {
  Address,
  Contract,
  Keypair,
  Networks,
  Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';

export const TESTNET_RPC_URL = 'https://soroban-testnet.stellar.org';
export const TESTNET_HORIZON_URL = 'https://horizon-testnet.stellar.org';
export const TESTNET_FRIENDBOT_URL = 'https://friendbot.stellar.org';
export const TESTNET_PASSPHRASE = Networks.TESTNET;
export const TESTNET_EXPLORER_BASE = 'https://stellar.expert/explorer/testnet';

export const TESTNET_CONTRACTS = {
  agentRegistry: 'CCWUS5VIZKC3RKHPI3COTIWPVA5VVP4T2XIS77LOKEB7VJQ4WFYVFIMP',
  policyManager: 'CBC2XWMXXM4SGH35NDUAM6DO2NEB6KJPSYWJF3HZVINHHXHWWBSMJYR7',
  trustEscrow: 'CDBYNK75COPFPUFRQO4JPE5EQA7TU5Z5VIWXV4BFMVXMGWUKORC6WWZX',
  proofVerifier: 'CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV',
  reputationRegistry: 'CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5',
  xlmSac: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
} as const;

export const ALLOWED_SOROBAN_ACTIONS = [
  'register_agent',
  'create_policy',
  'create_agreement',
  'fund_escrow',
  'start_execution',
  'submit_evidence',
  'approve_delivery',
  'release_payment',
  'cancel_agreement',
  'verify_ed25519',
  'transfer_xlm',
] as const;

export type SorobanAction = (typeof ALLOWED_SOROBAN_ACTIONS)[number];

const PUBLIC_KEY_RE = /^G[A-Z2-7]{55}$/;
const HEX64_RE = /^[0-9a-fA-F]{64}$/;
const HEX128_RE = /^[0-9a-fA-F]{128}$/;
const POSITIVE_INT_RE = /^[1-9][0-9]*$/;
const NON_NEG_INT_RE = /^[0-9]+$/;

function getRpcServer(): rpc.Server {
  return new rpc.Server(TESTNET_RPC_URL, { allowHttp: false });
}

export function assertPublicKey(value: unknown, field: string): string {
  if (typeof value !== 'string' || !PUBLIC_KEY_RE.test(value)) {
    throw new Error(`Invalid Stellar Testnet public key for ${field}`);
  }
  return value;
}

export function assertHex64(value: unknown, field: string): string {
  if (typeof value !== 'string' || !HEX64_RE.test(value)) {
    throw new Error(`Invalid 64-char hex BytesN<32> for ${field}`);
  }
  return value.toLowerCase();
}

function assertHex128(value: unknown, field: string): string {
  if (typeof value !== 'string' || !HEX128_RE.test(value)) {
    throw new Error(`Invalid 128-char hex BytesN<64> for ${field}`);
  }
  return value.toLowerCase();
}

function assertPositiveStroops(value: unknown, field: string): bigint {
  const s = String(value ?? '').trim();
  if (!POSITIVE_INT_RE.test(s)) {
    throw new Error(`${field} must be a positive integer stroops value`);
  }
  const n = BigInt(s);
  if (n > 100_000_000_000n) {
    throw new Error(`${field} exceeds Testnet safety limit (10,000 XLM)`);
  }
  return n;
}

function assertTimestamp(value: unknown, field: string): bigint {
  const s = String(value ?? '').trim();
  if (!NON_NEG_INT_RE.test(s)) {
    throw new Error(`${field} must be a non-negative Unix timestamp`);
  }
  return BigInt(s);
}

function bytesN32(hex: string): xdr.ScVal {
  return nativeToScVal(Buffer.from(hex, 'hex'), { type: 'bytes' });
}

function buildOperation(
  action: SorobanAction,
  sourcePublicKey: string,
  params: Record<string, unknown>
): { contractId: string; method: string; op: xdr.Operation } {
  switch (action) {
    case 'register_agent': {
      const agentId = assertHex64(params.agentIdHex, 'agentIdHex');
      const owner = assertPublicKey(params.owner ?? sourcePublicKey, 'owner');
      const keyCommitment = assertHex64(params.keyCommitmentHex, 'keyCommitmentHex');
      const metadataUri = String(params.metadataUri ?? '').trim();
      if (!metadataUri || metadataUri.length > 256) {
        throw new Error('metadataUri must be 1-256 characters');
      }
      const metadataHash = assertHex64(params.metadataHashHex, 'metadataHashHex');
      const contract = new Contract(TESTNET_CONTRACTS.agentRegistry);
      return {
        contractId: TESTNET_CONTRACTS.agentRegistry,
        method: 'register_agent',
        op: contract.call(
          'register_agent',
          bytesN32(agentId),
          Address.fromString(owner).toScVal(),
          bytesN32(keyCommitment),
          nativeToScVal(metadataUri, { type: 'string' }),
          bytesN32(metadataHash)
        ),
      };
    }

    case 'create_policy': {
      const policyId = assertHex64(params.policyIdHex, 'policyIdHex');
      const agentId = assertHex64(params.agentIdHex, 'agentIdHex');
      const owner = assertPublicKey(params.owner ?? sourcePublicKey, 'owner');
      const maxPerTx = assertPositiveStroops(params.maxPerTxStroops, 'maxPerTxStroops');
      const maxCumulative = assertPositiveStroops(params.maxCumulativeStroops, 'maxCumulativeStroops');
      if (maxPerTx > maxCumulative) {
        throw new Error('maxPerTxStroops cannot exceed maxCumulativeStroops');
      }
      const rawCounterparties = Array.isArray(params.allowedCounterparties)
        ? params.allowedCounterparties
        : [];
      if (rawCounterparties.length > 16) {
        throw new Error('Too many allowed counterparties (max 16)');
      }
      const counterpartiesScVal = xdr.ScVal.scvVec(
        rawCounterparties.map((addr) => Address.fromString(assertPublicKey(addr, 'counterparty')).toScVal())
      );
      const validFrom = assertTimestamp(params.validFrom, 'validFrom');
      const expiresAt = assertTimestamp(params.expiresAt, 'expiresAt');
      if (expiresAt <= validFrom) {
        throw new Error('expiresAt must be greater than validFrom');
      }
      const contract = new Contract(TESTNET_CONTRACTS.policyManager);
      return {
        contractId: TESTNET_CONTRACTS.policyManager,
        method: 'create_policy',
        op: contract.call(
          'create_policy',
          bytesN32(policyId),
          bytesN32(agentId),
          Address.fromString(owner).toScVal(),
          Address.fromString(TESTNET_CONTRACTS.xlmSac).toScVal(),
          nativeToScVal(maxPerTx, { type: 'i128' }),
          nativeToScVal(maxCumulative, { type: 'i128' }),
          counterpartiesScVal,
          nativeToScVal(validFrom, { type: 'u64' }),
          nativeToScVal(expiresAt, { type: 'u64' })
        ),
      };
    }

    case 'create_agreement': {
      const agreementId = assertHex64(params.agreementIdHex, 'agreementIdHex');
      const buyerAgent = assertHex64(params.buyerAgentHex, 'buyerAgentHex');
      const providerAgent = assertHex64(params.providerAgentHex, 'providerAgentHex');
      const buyerOwner = assertPublicKey(params.buyerOwner ?? sourcePublicKey, 'buyerOwner');
      const providerOwner = assertPublicKey(params.providerOwner, 'providerOwner');
      const arbitrator = assertPublicKey(params.arbitrator, 'arbitrator');
      const paymentAmount = assertPositiveStroops(params.paymentAmountStroops, 'paymentAmountStroops');
      const taskHash = assertHex64(params.taskDescriptionHash, 'taskDescriptionHash');
      const criteriaHash = assertHex64(params.acceptanceCriteriaHash, 'acceptanceCriteriaHash');
      const deadline = assertTimestamp(params.deadline, 'deadline');

      if (buyerAgent === providerAgent || buyerOwner === providerOwner || arbitrator === buyerOwner || arbitrator === providerOwner) {
        throw new Error('Buyer, provider, and arbitrator must be distinct addresses/agents');
      }

      const contract = new Contract(TESTNET_CONTRACTS.trustEscrow);
      return {
        contractId: TESTNET_CONTRACTS.trustEscrow,
        method: 'create_agreement',
        op: contract.call(
          'create_agreement',
          bytesN32(agreementId),
          bytesN32(buyerAgent),
          bytesN32(providerAgent),
          Address.fromString(buyerOwner).toScVal(),
          Address.fromString(providerOwner).toScVal(),
          Address.fromString(arbitrator).toScVal(),
          Address.fromString(TESTNET_CONTRACTS.xlmSac).toScVal(),
          nativeToScVal(paymentAmount, { type: 'i128' }),
          bytesN32(taskHash),
          bytesN32(criteriaHash),
          nativeToScVal(deadline, { type: 'u64' })
        ),
      };
    }

    case 'fund_escrow':
    case 'start_execution':
    case 'cancel_agreement': {
      const agreementId = assertHex64(params.agreementIdHex, 'agreementIdHex');
      const contract = new Contract(TESTNET_CONTRACTS.trustEscrow);
      return {
        contractId: TESTNET_CONTRACTS.trustEscrow,
        method: action,
        op: contract.call(action, bytesN32(agreementId)),
      };
    }

    case 'approve_delivery':
    case 'release_payment': {
      const agreementId = assertHex64(params.agreementIdHex, 'agreementIdHex');
      const caller = assertPublicKey(params.caller ?? sourcePublicKey, 'caller');
      const contract = new Contract(TESTNET_CONTRACTS.trustEscrow);
      return {
        contractId: TESTNET_CONTRACTS.trustEscrow,
        method: action,
        op: contract.call(action, bytesN32(agreementId), Address.fromString(caller).toScVal()),
      };
    }

    case 'submit_evidence': {
      const agreementId = assertHex64(params.agreementIdHex, 'agreementIdHex');
      const commitment = assertHex64(params.evidenceCommitmentHex, 'evidenceCommitmentHex');
      const contract = new Contract(TESTNET_CONTRACTS.trustEscrow);
      return {
        contractId: TESTNET_CONTRACTS.trustEscrow,
        method: 'submit_evidence',
        op: contract.call('submit_evidence', bytesN32(agreementId), bytesN32(commitment)),
      };
    }

    case 'verify_ed25519': {
      const proofId = assertHex64(params.proofIdHex, 'proofIdHex');
      const agentId = assertHex64(params.agentIdHex, 'agentIdHex');
      const agreementId = assertHex64(params.agreementIdHex, 'agreementIdHex');
      const pubKeyHex = assertHex64(params.publicKeyHex, 'publicKeyHex');
      const messageText = String(params.message ?? '');
      const msgBuf = Buffer.from(messageText, 'utf8');
      if (msgBuf.length === 0 || msgBuf.length > 1024) {
        throw new Error('message must be 1-1024 UTF-8 bytes');
      }
      const sigHex = assertHex128(params.signatureHex, 'signatureHex');
      const contract = new Contract(TESTNET_CONTRACTS.proofVerifier);
      return {
        contractId: TESTNET_CONTRACTS.proofVerifier,
        method: 'verify_ed25519',
        op: contract.call(
          'verify_ed25519',
          bytesN32(proofId),
          bytesN32(agentId),
          bytesN32(agreementId),
          bytesN32(pubKeyHex),
          nativeToScVal(msgBuf, { type: 'bytes' }),
          nativeToScVal(Buffer.from(sigHex, 'hex'), { type: 'bytes' })
        ),
      };
    }

    case 'transfer_xlm': {
      const from = assertPublicKey(params.from ?? sourcePublicKey, 'from');
      const to = assertPublicKey(params.to, 'to');
      const amount = assertPositiveStroops(params.amountStroops, 'amountStroops');
      const contract = new Contract(TESTNET_CONTRACTS.xlmSac);
      return {
        contractId: TESTNET_CONTRACTS.xlmSac,
        method: 'transfer',
        op: contract.call(
          'transfer',
          Address.fromString(from).toScVal(),
          Address.fromString(to).toScVal(),
          nativeToScVal(amount, { type: 'i128' })
        ),
      };
    }
  }
}

export async function prepareSorobanAction(params: {
  action: SorobanAction;
  sourcePublicKey: string;
  args: Record<string, unknown>;
}) {
  const source = assertPublicKey(params.sourcePublicKey, 'sourcePublicKey');
  const server = getRpcServer();
  const account = await server.getAccount(source);
  const { contractId, method, op } = buildOperation(params.action, source, params.args);

  const tx = new TransactionBuilder(account, {
    fee: '100000',
    networkPassphrase: TESTNET_PASSPHRASE,
  })
    .addOperation(op)
    .setTimeout(120)
    .build();

  let prepared: Transaction;
  try {
    prepared = await server.prepareTransaction(tx);
  } catch (err) {
    throw new Error(
      `Soroban simulation rejected ${method}: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  return {
    preparedXdr: prepared.toXDR(),
    txHashHex: Buffer.from(prepared.hash()).toString('hex'),
    contractId,
    method,
    fee: prepared.fee,
    networkPassphrase: TESTNET_PASSPHRASE,
  };
}

function serializeScValSafe(val: unknown): unknown {
  return JSON.parse(
    JSON.stringify(val, (_k, v: unknown) => {
      if (typeof v === 'bigint') return v.toString();
      if (v instanceof Uint8Array || Buffer.isBuffer(v)) return Buffer.from(v).toString('hex');
      return v;
    })
  );
}

export async function submitSignedSorobanTx(input: {
  signedXdr?: string;
  preparedXdr?: string;
  signatureHex?: string;
  publicKey?: string;
}) {
  let tx: Transaction;
  if (input.signedXdr) {
    const parsed = TransactionBuilder.fromXDR(input.signedXdr, TESTNET_PASSPHRASE);
    if (!(parsed instanceof Transaction)) {
      throw new Error('Only standard Soroban transactions are supported');
    }
    tx = parsed;
  } else {
    if (!input.preparedXdr || !input.signatureHex || !input.publicKey) {
      throw new Error('Provide either signedXdr or (preparedXdr, signatureHex, publicKey)');
    }
    const pub = assertPublicKey(input.publicKey, 'publicKey');
    const sigHex = assertHex128(input.signatureHex, 'signatureHex');
    const parsed = TransactionBuilder.fromXDR(input.preparedXdr, TESTNET_PASSPHRASE);
    if (!(parsed instanceof Transaction)) {
      throw new Error('Invalid prepared transaction XDR');
    }
    const kp = Keypair.fromPublicKey(pub);
    const sigBuf = Buffer.from(sigHex, 'hex');
    const txHash = parsed.hash();
    if (!kp.verify(txHash, sigBuf)) {
      throw new Error('Ed25519 signature does not match transaction hash and public key');
    }
    parsed.signatures.push(
      new xdr.DecoratedSignature({
        hint: kp.signatureHint(),
        signature: sigBuf,
      })
    );
    tx = parsed;
  }

  const server = getRpcServer();
  const sent = await server.sendTransaction(tx);
  const hash = sent.hash;

  if (sent.status === 'ERROR') {
    throw new Error(
      `Stellar Testnet rejected transaction: ${sent.errorResult?.toXDR('base64') ?? 'ERROR'}`
    );
  }

  const explorerUrl = `${TESTNET_EXPLORER_BASE}/tx/${hash}`;
  // Poll up to ~35s for confirmation on Stellar Testnet (~5s ledger close)
  for (let i = 0; i < 18; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const status = await server.getTransaction(hash);
    if (status.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      const returnValue = status.returnValue
        ? serializeScValSafe(scValToNative(status.returnValue))
        : null;
      return {
        hash,
        status: 'SUCCESS' as const,
        ledger: status.ledger,
        explorerUrl,
        returnValue,
      };
    }
    if (status.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`Transaction failed on-chain (ledger ${status.ledger}): ${explorerUrl}`);
    }
  }

  return {
    hash,
    status: 'PENDING' as const,
    ledger: null,
    explorerUrl,
    returnValue: null,
  };
}

export async function getAccountBalance(publicKey: string): Promise<{
  exists: boolean;
  xlmBalance: string;
}> {
  const pub = assertPublicKey(publicKey, 'publicKey');
  const res = await fetch(`${TESTNET_HORIZON_URL}/accounts/${pub}`, {
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (res.status === 404) {
    return { exists: false, xlmBalance: '0' };
  }
  if (!res.ok) {
    throw new Error(`Horizon returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    balances?: Array<{ asset_type: string; balance: string }>;
  };
  const native = data.balances?.find((b) => b.asset_type === 'native');
  return { exists: true, xlmBalance: native?.balance ?? '0' };
}

export async function fundTestnetFriendbot(publicKey: string): Promise<{
  funded: boolean;
  xlmBalance: string;
}> {
  const pub = assertPublicKey(publicKey, 'publicKey');
  const res = await fetch(`${TESTNET_FRIENDBOT_URL}/?addr=${encodeURIComponent(pub)}`, {
    signal: AbortSignal.timeout(20_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    // Already funded accounts return 400 from Friendbot; return current balance cleanly
    if (res.status === 400 && /already funded/i.test(body)) {
      const bal = await getAccountBalance(pub);
      return { funded: true, xlmBalance: bal.xlmBalance };
    }
    throw new Error(`Friendbot returned HTTP ${res.status}`);
  }
  const bal = await getAccountBalance(pub);
  return { funded: true, xlmBalance: bal.xlmBalance };
}

async function simulateRead(contractId: string, method: string, args: xdr.ScVal[] = []) {
  const server = getRpcServer();
  // Read-only simulation uses the public deployer address (never signs or mutates)
  const source = 'GAVNAPBC4KWCUJNINBTD7XGR5XXJYF7Q44X7MPWF3BJVK2KNPZVZIOGD';
  const account = await server.getAccount(source);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, {
    fee: '100',
    networkPassphrase: TESTNET_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();
  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result) {
    throw new Error(rpc.Api.isSimulationError(sim) ? sim.error : 'Empty simulation result');
  }
  return serializeScValSafe(scValToNative(sim.result.retval));
}

export async function getLiveOnChainCounts(): Promise<{
  latestLedger: number | null;
  agentCount: number | null;
  agreementCount: number | null;
  verificationCount: number | null;
}> {
  const server = getRpcServer();
  const [health, agents, agreements, proofs] = await Promise.allSettled([
    server.getHealth(),
    simulateRead(TESTNET_CONTRACTS.agentRegistry, 'get_agent_count'),
    simulateRead(TESTNET_CONTRACTS.trustEscrow, 'get_agreement_count'),
    simulateRead(TESTNET_CONTRACTS.proofVerifier, 'get_verification_count'),
  ]);
  return {
    latestLedger: health.status === 'fulfilled' ? health.value.latestLedger : null,
    agentCount: agents.status === 'fulfilled' ? Number(agents.value) : null,
    agreementCount: agreements.status === 'fulfilled' ? Number(agreements.value) : null,
    verificationCount: proofs.status === 'fulfilled' ? Number(proofs.value) : null,
  };
}

export async function getOnChainReputationSummary(agentIdHex: string) {
  const id = assertHex64(agentIdHex, 'agentIdHex');
  return simulateRead(TESTNET_CONTRACTS.reputationRegistry, 'get_agent_reputation', [bytesN32(id)]);
}
