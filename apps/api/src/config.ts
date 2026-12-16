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
});

export interface ApiContractsConfig {
  agentRegistry: string;
  policyManager: string;
  trustEscrow: string;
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
        };
      };
      return {
        agentRegistry: m.contracts.agentRegistry.contractId,
        policyManager: m.contracts.policyManager.contractId,
        trustEscrow: m.contracts.trustEscrow.contractId,
      };
    }
  }
  return {
    agentRegistry: process.env.AGENT_REGISTRY_CONTRACT_ID ?? '',
    policyManager: process.env.POLICY_MANAGER_CONTRACT_ID ?? '',
    trustEscrow: process.env.TRUST_ESCROW_CONTRACT_ID ?? '',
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
    },
  };
}
