import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const STELLAR_RPC_URL = 'https://soroban-testnet.stellar.org';

const FLAGSHIP_TXS = [
  {
    id: 'escrow-settlement',
    label: 'Phase 4 Escrow Release (1.0 XLM)',
    contract: 'TrustEscrow',
    hash: '5fdc7bdcf9e8bae118abe8e1821f4daa37a1cda8892db8d2ab067d7190f02b24',
    expectedLedger: 6278648,
  },
  {
    id: 'proof-ed25519',
    label: 'Phase 5 Ed25519 Verification',
    contract: 'ProofVerifier',
    hash: '0052f51c50872ba9084225675c2e8000577b5aa33e299e3b3410ca68f4fd6a6e',
    expectedLedger: 6279249,
  },
  {
    id: 'proof-mldsa44',
    label: 'Phase 5 ML-DSA-44 Verification',
    contract: 'ProofVerifier',
    hash: '48698a7e4be402be85ab2230b945297d7d7716ca05abc6aebfd1526890b394f0',
    expectedLedger: 6279251,
  },
  {
    id: 'proof-groth16',
    label: 'Phase 5 Groth16 BN254 Proof',
    contract: 'ProofVerifier',
    hash: 'b806e16a99ca3e7cffa8b7563e2948ab0de05ca84e6e72e7417078a8ae5811ba',
    expectedLedger: 6279253,
  },
  {
    id: 'x402-payment',
    label: 'Phase 6 x402 V2 Settlement (0.5 XLM)',
    contract: 'XLM SAC',
    hash: '238d97d6a7b75064b3575d4a13d12c8d57d0dc915365dededd141e00c51840aa',
    expectedLedger: 6279526,
  },
  {
    id: 'reputation-record',
    label: 'Phase 7 Reputation Completion',
    contract: 'ReputationRegistry',
    hash: 'e9d6657efd192a7c276fcf1b9fbe5675fd3709e1c1a86b2271e4729d63e6c57d',
    expectedLedger: 6279977,
  },
] as const;

async function rpcCall<T>(method: string, params?: Record<string, unknown>): Promise<T> {
  const res = await fetch(STELLAR_RPC_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: method,
      method,
      ...(params ? { params } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`RPC HTTP ${res.status}`);
  }
  const json = (await res.json()) as { result?: T; error?: { message?: string } };
  if (json.error || !json.result) {
    throw new Error(json.error?.message ?? `RPC error for ${method}`);
  }
  return json.result;
}

async function fetchJsonWithTiming(url: string, timeoutMs = 12_000) {
  const t0 = Date.now();
  const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' });
  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const json = (await res.json()) as Record<string, unknown>;
  return { json, latencyMs };
}

export async function GET() {
  const verifiedAt = new Date().toISOString();
  const apiV1Base = (process.env.ORBIT_TRUST_API_URL ?? 'http://127.0.0.1:4000/api/v1').replace(/\/+$/, '');
  const apiRoot = apiV1Base.replace(/\/api\/v1$/, '');

  // 1. Live Stellar Testnet RPC Health + Network
  let stellarRpc: {
    reachable: boolean;
    status: string;
    latestLedger: number | null;
    oldestLedger: number | null;
    ledgerRetentionWindow: number | null;
    protocolVersion: number | null;
    passphrase: string | null;
    latencyMs: number | null;
    error: string | null;
  } = {
    reachable: false,
    status: 'UNAVAILABLE',
    latestLedger: null,
    oldestLedger: null,
    ledgerRetentionWindow: null,
    protocolVersion: null,
    passphrase: null,
    latencyMs: null,
    error: null,
  };

  try {
    const t0 = Date.now();
    const [health, network] = await Promise.all([
      rpcCall<{
        status: string;
        latestLedger: number;
        oldestLedger: number;
        ledgerRetentionWindow: number;
      }>('getHealth'),
      rpcCall<{ protocolVersion: number; passphrase: string }>('getNetwork'),
    ]);
    stellarRpc = {
      reachable: true,
      status: health.status,
      latestLedger: health.latestLedger,
      oldestLedger: health.oldestLedger,
      ledgerRetentionWindow: health.ledgerRetentionWindow,
      protocolVersion: network.protocolVersion,
      passphrase: network.passphrase,
      latencyMs: Date.now() - t0,
      error: null,
    };
  } catch (err) {
    stellarRpc.error = err instanceof Error ? err.message : 'Unable to reach Stellar Testnet RPC';
  }

  // 2. Live Transaction Probes (honestly reports RPC rolling retention window)
  const oldestLedger = stellarRpc.oldestLedger;
  const transactions = await Promise.all(
    FLAGSHIP_TXS.map(async (tx) => {
      const explorerUrl = `https://stellar.expert/explorer/testnet/tx/${tx.hash}`;
      if (!stellarRpc.reachable) {
        return { ...tx, rpcStatus: 'RPC_UNAVAILABLE', ledger: null, explorerUrl };
      }
      if (oldestLedger !== null && tx.expectedLedger < oldestLedger) {
        return {
          ...tx,
          rpcStatus: 'AGED_OUT_OF_RPC_WINDOW',
          ledger: tx.expectedLedger,
          explorerUrl,
        };
      }
      try {
        const res = await rpcCall<{ status: string; ledger?: number }>('getTransaction', {
          hash: tx.hash,
        });
        return {
          ...tx,
          rpcStatus: res.status,
          ledger: res.ledger ?? tx.expectedLedger,
          explorerUrl,
        };
      } catch {
        return { ...tx, rpcStatus: 'LOOKUP_ERROR', ledger: null, explorerUrl };
      }
    })
  );

  // 3. Live API + Neon Read-Only Stack Probe
  const apiStack: {
    reachable: boolean;
    database: string | null;
    network: string | null;
    latencyMs: number | null;
    contractCount: number | null;
    indexedEvents: number | null;
    confirmedReputationRecords: number | null;
    error: string | null;
  } = {
    reachable: false,
    database: null,
    network: null,
    latencyMs: null,
    contractCount: null,
    indexedEvents: null,
    confirmedReputationRecords: null,
    error: null,
  };

  try {
    const [readyRes, contractsRes, idxRes, repRes] = await Promise.all([
      fetchJsonWithTiming(`${apiRoot}/ready`),
      fetchJsonWithTiming(`${apiV1Base}/contracts`),
      fetchJsonWithTiming(`${apiV1Base}/indexer/status`),
      fetchJsonWithTiming(`${apiV1Base}/reputation/analytics`),
    ]);

    const contractsData = (contractsRes.json.data as { contracts?: Record<string, string> } | undefined)?.contracts;
    const idxData = idxRes.json.data as { totalIndexedEvents?: number } | undefined;
    const repData = repRes.json.data as { totalVerifiedRecords?: number } | undefined;

    apiStack.reachable = true;
    apiStack.database = typeof readyRes.json.database === 'string' ? readyRes.json.database : null;
    apiStack.network = typeof readyRes.json.network === 'string' ? readyRes.json.network : null;
    apiStack.latencyMs = readyRes.latencyMs;
    apiStack.contractCount = contractsData ? Object.keys(contractsData).length : null;
    apiStack.indexedEvents = typeof idxData?.totalIndexedEvents === 'number' ? idxData.totalIndexedEvents : null;
    apiStack.confirmedReputationRecords =
      typeof repData?.totalVerifiedRecords === 'number' ? repData.totalVerifiedRecords : null;
  } catch (err) {
    apiStack.error = err instanceof Error ? err.message : 'Unable to reach read-only ORBIT TRUST API';
  }

  return NextResponse.json(
    { ok: true, verifiedAt, stellarRpc, apiStack, transactions },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
