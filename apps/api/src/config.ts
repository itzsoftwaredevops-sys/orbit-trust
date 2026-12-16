import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';
import { assertTestnetOnly } from '@orbit-trust/stellar-client';

const EnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  API_HOST: z.string().default('0.0.0.0'),
  API_CORS_ORIGIN: z.string().default('http://localhost:3000'),
  RATE_LIMIT_MAX: z.coerce.number().int().min(10).default(100),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60_000),
  STELLAR_NETWORK: z.literal('testnet').default('testnet'),
  STELLAR_NETWORK_PASSPHRASE: z.string().default('Test SDF Network ; September 2015'),
  STELLAR_RPC_URL: z.string().url().default('https://soroban-testnet.stellar.org'),
  X402_FACILITATOR_SECRET_KEY: z.string().optional(),
  X402_PAY_TO_PUBLIC_KEY: z
    .string()
    .default('GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3'),
  X402_PAYMENT_ASSET_CONTRACT_ID: z
    .string()
    .default('CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC'),
  X402_PAYMENT_ASSET_SYMBOL: z.string().default('XLM'),
  X402_PAYMENT_AMOUNT_ATOMIC: z.string().regex(/^[1-9][0-9]*$/).default('5000000'),
  X402_MAX_TIMEOUT_SECONDS: z.coerce.number().int().min(10).max(600).default(120),
});

export interface ApiContractsConfig {
  agentRegistry: string;
  policyManager: string;
  trustEscrow: string;
  proofVerifier: string;
  reputationRegistry: string;
}

export interface ApiPaymentConfig {
  facilitatorSecretKey?: string;
  payToPublicKey: string;
  paymentAssetContractId: string;
  paymentAssetSymbol: string;
  paymentAmountAtomic: string;
  maxTimeoutSeconds: number;
}

export interface ApiConfig {
  databaseUrl: string;
  port: number;
  host: string;
  corsOrigin: string;
  rateLimitMax: number;
  rateLimitWindowMs: number;
  stellarNetwork: 'testnet';
  stellarNetworkPassphrase: string;
  stellarRpcUrl: string;
  contracts: ApiContractsConfig;
  payment: ApiPaymentConfig;
}

function loadManifestContracts(): ApiContractsConfig {
  const candidates = [
    resolve(process.cwd(), 'deployments/testnet/deployment-manifest.json'),
    resolve(process.cwd(), '../../deployments/testnet/deployment-manifest.json'),
  ];
  for (const p of candidates) {
    if (existsSync(p)) {
      const m = JSON.parse(readFileSync(p, 'utf8')) as {
        contracts: {
          agentRegistry: { contractId: string };
          policyManager: { contractId: string };
          trustEscrow: { contractId: string };
          proofVerifier?: { contractId: string };
          reputationRegistry?: { contractId: string };
        };
      };
      return {
        agentRegistry: m.contracts.agentRegistry.contractId,
        policyManager: m.contracts.policyManager.contractId,
        trustEscrow: m.contracts.trustEscrow.contractId,
        proofVerifier:
          m.contracts.proofVerifier?.contractId ??
          'CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV',
        reputationRegistry:
          m.contracts.reputationRegistry?.contractId ??
          'CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5',
      };
    }
  }
  return {
    agentRegistry: process.env.AGENT_REGISTRY_CONTRACT_ID ?? '',
    policyManager: process.env.POLICY_MANAGER_CONTRACT_ID ?? '',
    trustEscrow: process.env.TRUST_ESCROW_CONTRACT_ID ?? '',
    proofVerifier:
      process.env.PROOF_VERIFIER_CONTRACT_ID ??
      'CCPZY7LE5X6TZJETXPGXYZC7SYXWXO4BCX4IENQHA2UUI2L6XTGTB2VV',
    reputationRegistry:
      process.env.REPUTATION_REGISTRY_CONTRACT_ID ??
      'CBCQL36S2ZRHF5G5W3YHYXSTDBKXRARINNX5NV5IYW22MALDKTSM5ED5',
  };
}

export function loadApiConfig(env: Record<string, string | undefined> = process.env): ApiConfig {
  const parsed = EnvSchema.parse(env);
  assertTestnetOnly({
    network: parsed.STELLAR_NETWORK,
    networkPassphrase: parsed.STELLAR_NETWORK_PASSPHRASE,
    rpcUrl: parsed.STELLAR_RPC_URL,
  });

  const manifestContracts = loadManifestContracts();
  return {
    databaseUrl: parsed.DATABASE_URL,
    port: parsed.API_PORT,
    host: parsed.API_HOST,
    corsOrigin: parsed.API_CORS_ORIGIN,
    rateLimitMax: parsed.RATE_LIMIT_MAX,
    rateLimitWindowMs: parsed.RATE_LIMIT_WINDOW_MS,
    stellarNetwork: parsed.STELLAR_NETWORK,
    stellarNetworkPassphrase: parsed.STELLAR_NETWORK_PASSPHRASE,
    stellarRpcUrl: parsed.STELLAR_RPC_URL,
    contracts: {
      agentRegistry: env.AGENT_REGISTRY_CONTRACT_ID || manifestContracts.agentRegistry,
      policyManager: env.POLICY_MANAGER_CONTRACT_ID || manifestContracts.policyManager,
      trustEscrow: env.TRUST_ESCROW_CONTRACT_ID || manifestContracts.trustEscrow,
      proofVerifier: env.PROOF_VERIFIER_CONTRACT_ID || manifestContracts.proofVerifier,
      reputationRegistry:
        env.REPUTATION_REGISTRY_CONTRACT_ID || manifestContracts.reputationRegistry,
    },
    payment: {
      facilitatorSecretKey: parsed.X402_FACILITATOR_SECRET_KEY || undefined,
      payToPublicKey: parsed.X402_PAY_TO_PUBLIC_KEY,
      paymentAssetContractId: parsed.X402_PAYMENT_ASSET_CONTRACT_ID,
      paymentAssetSymbol: parsed.X402_PAYMENT_ASSET_SYMBOL,
      paymentAmountAtomic: parsed.X402_PAYMENT_AMOUNT_ATOMIC,
      maxTimeoutSeconds: parsed.X402_MAX_TIMEOUT_SECONDS,
    },
  };
}
