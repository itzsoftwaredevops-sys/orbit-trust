import { Networks, StrKey } from '@stellar/stellar-sdk';
import { STELLAR_TESTNET, type ContractAddresses } from '@orbit-trust/shared';
import { StellarClientError } from './errors.js';

export interface StellarClientConfig {
  network: 'testnet';
  networkPassphrase: string;
  rpcUrl: string;
  horizonUrl: string;
  friendbotUrl: string;
  explorerBaseUrl: string;
  maxRetries: number;
  retryDelayMs: number;
  pollIntervalMs: number;
  pollTimeoutMs: number;
  defaultFee: string;
  txTimeoutSeconds: number;
  contracts?: Partial<ContractAddresses>;
}

const FORBIDDEN_MAINNET_HOSTS = [
  'horizon.stellar.org',
  'soroban-mainnet',
  'mainnet.stellar',
  'pubnet',
];

/**
 * Enforces strict Testnet-only safeguards. Rejects Mainnet passphrases,
 * Mainnet RPC endpoints, or non-testnet network identifiers.
 */
export function assertTestnetOnly(config: {
  network: string;
  networkPassphrase: string;
  rpcUrl: string;
  horizonUrl?: string;
}): void {
  if (config.network.toLowerCase() !== 'testnet') {
    throw new StellarClientError(
      'MAINNET_FORBIDDEN',
      `Only Stellar Testnet is permitted in this build; received network="${config.network}".`
    );
  }

  if (
    config.networkPassphrase === Networks.PUBLIC ||
    config.networkPassphrase !== Networks.TESTNET
  ) {
    throw new StellarClientError(
      'MAINNET_FORBIDDEN',
      'Refusing non-Testnet network passphrase. Mainnet execution is strictly disabled.'
    );
  }

  const urlsToCheck = [config.rpcUrl, config.horizonUrl ?? ''].map((u) => u.toLowerCase());
  for (const url of urlsToCheck) {
    if (FORBIDDEN_MAINNET_HOSTS.some((host) => url.includes(host))) {
      throw new StellarClientError(
        'MAINNET_FORBIDDEN',
        `Refusing Mainnet/Pubnet endpoint URL: ${url}`
      );
    }
  }
}

export function validateContractId(contractId: string, label = 'contractId'): string {
  if (!contractId || !StrKey.isValidContract(contractId)) {
    throw new StellarClientError(
      'INVALID_CONTRACT_ID',
      `Invalid Soroban contract ID for ${label}: "${contractId}"`
    );
  }
  return contractId;
}

export function createTestnetConfig(
  overrides: Partial<StellarClientConfig> = {}
): StellarClientConfig {
  const config: StellarClientConfig = {
    network: 'testnet',
    networkPassphrase: overrides.networkPassphrase ?? STELLAR_TESTNET.passphrase,
    rpcUrl: overrides.rpcUrl ?? STELLAR_TESTNET.rpcUrl,
    horizonUrl: overrides.horizonUrl ?? STELLAR_TESTNET.horizonUrl,
    friendbotUrl: overrides.friendbotUrl ?? STELLAR_TESTNET.friendbotUrl,
    explorerBaseUrl: overrides.explorerBaseUrl ?? STELLAR_TESTNET.explorerBaseUrl,
    maxRetries: overrides.maxRetries ?? 3,
    retryDelayMs: overrides.retryDelayMs ?? 1_000,
    pollIntervalMs: overrides.pollIntervalMs ?? 2_000,
    pollTimeoutMs: overrides.pollTimeoutMs ?? 60_000,
    defaultFee: overrides.defaultFee ?? '100000',
    txTimeoutSeconds: overrides.txTimeoutSeconds ?? 60,
    contracts: overrides.contracts,
  };

  assertTestnetOnly(config);
  return config;
}

export function loadConfigFromEnv(
  env: Record<string, string | undefined> = process.env
): StellarClientConfig {
  const network = (env.STELLAR_NETWORK ?? 'testnet') as 'testnet';
  const rpcUrl = env.STELLAR_RPC_URL ?? STELLAR_TESTNET.rpcUrl;
  const horizonUrl = env.STELLAR_HORIZON_URL ?? STELLAR_TESTNET.horizonUrl;
  const networkPassphrase = env.STELLAR_NETWORK_PASSPHRASE ?? STELLAR_TESTNET.passphrase;

  assertTestnetOnly({ network, networkPassphrase, rpcUrl, horizonUrl });

  const contracts: Partial<ContractAddresses> = {};
  if (env.AGENT_REGISTRY_CONTRACT_ID) {
    contracts.agentRegistry = validateContractId(env.AGENT_REGISTRY_CONTRACT_ID, 'AGENT_REGISTRY');
  }
  if (env.POLICY_MANAGER_CONTRACT_ID) {
    contracts.policyManager = validateContractId(env.POLICY_MANAGER_CONTRACT_ID, 'POLICY_MANAGER');
  }
  if (env.TRUST_ESCROW_CONTRACT_ID) {
    contracts.trustEscrow = validateContractId(env.TRUST_ESCROW_CONTRACT_ID, 'TRUST_ESCROW');
  }

  return createTestnetConfig({
    network,
    networkPassphrase,
    rpcUrl,
    horizonUrl,
    friendbotUrl: env.STELLAR_FRIENDBOT_URL ?? STELLAR_TESTNET.friendbotUrl,
    explorerBaseUrl: env.STELLAR_EXPLORER_BASE_URL ?? STELLAR_TESTNET.explorerBaseUrl,
    contracts,
  });
}
