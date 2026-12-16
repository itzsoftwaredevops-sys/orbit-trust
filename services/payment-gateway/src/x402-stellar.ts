import { createHash } from 'node:crypto';
import type {
  PaymentPayload,
  PaymentRequired,
  PaymentRequirements,
  SettleResponse,
  VerifyResponse,
} from '@x402/core/types';
import {
  DEFAULT_TESTNET_RPC_URL,
  STELLAR_TESTNET_CAIP2,
  USDC_TESTNET_ADDRESS,
  createEd25519Signer,
  validateStellarAssetAddress,
  validateStellarDestinationAddress,
} from '@x402/stellar';
import { ExactStellarScheme as ExactStellarClientScheme } from '@x402/stellar/exact/client';
import { ExactStellarScheme as ExactStellarFacilitatorScheme } from '@x402/stellar/exact/facilitator';
import {
  evaluateSpendingPolicy,
  type SpendingPolicySnapshot,
} from '@orbit-trust/policy-engine';
import type { PaymentProtocolAdapter } from './types.js';

export const X402_VERSION = 2 as const;
export const X402_SCHEME_EXACT = 'exact' as const;
export const XLM_TESTNET_SAC = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
export const ALLOWED_TESTNET_ASSETS: ReadonlySet<string> = new Set([
  XLM_TESTNET_SAC,
  USDC_TESTNET_ADDRESS,
]);

export function encodeBase64Json(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), 'utf8').toString('base64');
}

export function decodeBase64Json<T>(headerValue: string): T {
  const raw = Buffer.from(headerValue.trim(), 'base64').toString('utf8');
  return JSON.parse(raw) as T;
}

export function buildX402PaymentRequired(params: {
  resourceUrl: string;
  description: string;
  payTo: string;
  amountStroops: string;
  assetContract?: string;
  maxTimeoutSeconds?: number;
  feePayer?: string;
}): PaymentRequired {
  const asset = params.assetContract ?? XLM_TESTNET_SAC;
  if (!ALLOWED_TESTNET_ASSETS.has(asset)) {
    throw new Error(`Unsupported Testnet asset contract: ${asset}`);
  }
  if (!validateStellarAssetAddress(asset)) {
    throw new Error(`Invalid Stellar asset contract address: ${asset}`);
  }
  if (!validateStellarDestinationAddress(params.payTo)) {
    throw new Error(`Invalid Stellar destination address: ${params.payTo}`);
  }
  if (!/^[1-9][0-9]*$/.test(params.amountStroops)) {
    throw new Error(`Invalid integer stroop amount: ${params.amountStroops}`);
  }

  return {
    x402Version: X402_VERSION,
    error: 'Payment required to access this ORBIT TRUST resource',
    resource: {
      url: params.resourceUrl,
      description: params.description,
      mimeType: 'application/json',
    },
    accepts: [
      {
        scheme: X402_SCHEME_EXACT,
        network: STELLAR_TESTNET_CAIP2,
        asset,
        amount: params.amountStroops,
        payTo: params.payTo,
        maxTimeoutSeconds: params.maxTimeoutSeconds ?? 120,
        extra: {
          areFeesSponsored: true,
          ...(params.feePayer ? { feePayer: params.feePayer } : {}),
        },
      },
    ],
  };
}

/**
 * Self-hosted x402 V2 Stellar Testnet Facilitator wrapping official @x402/stellar@2.34.0.
 * Sponsors Testnet fees via the configured facilitator signer; strictly enforces Testnet-only.
 */
export class OrbitStellarX402Facilitator implements PaymentProtocolAdapter {
  public readonly protocol = 'x402' as const;
  private readonly scheme: ExactStellarFacilitatorScheme;
  private readonly rpcUrl: string;

  constructor(facilitatorSecretKey: string, rpcUrl = DEFAULT_TESTNET_RPC_URL) {
    this.rpcUrl = rpcUrl;
    const signer = createEd25519Signer(facilitatorSecretKey, STELLAR_TESTNET_CAIP2);
    this.scheme = new ExactStellarFacilitatorScheme([signer], {
      rpcConfig: { url: rpcUrl },
      areFeesSponsored: true,
      maxTransactionFeeStroops: 200_000,
    });
  }

  public getCapabilities() {
    return this.getSupported();
  }

  public getSupported() {
    return {
      x402Version: X402_VERSION,
      kinds: [
        {
          x402Version: X402_VERSION,
          scheme: X402_SCHEME_EXACT,
          network: STELLAR_TESTNET_CAIP2,
          extra: this.scheme.getExtra(STELLAR_TESTNET_CAIP2),
        },
      ],
      signers: {
        [STELLAR_TESTNET_CAIP2]: this.scheme.getSigners(STELLAR_TESTNET_CAIP2),
      },
      assets: [XLM_TESTNET_SAC, USDC_TESTNET_ADDRESS],
      rpcUrl: this.rpcUrl,
    };
  }

  public async verify(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<VerifyResponse> {
    if (requirements.network !== STELLAR_TESTNET_CAIP2) {
      return { isValid: false, invalidReason: 'UNSUPPORTED_NETWORK_TESTNET_ONLY' };
    }
    if (!ALLOWED_TESTNET_ASSETS.has(requirements.asset)) {
      return { isValid: false, invalidReason: 'UNSUPPORTED_ASSET' };
    }
    return this.scheme.verify(payload, requirements);
  }

  public async settle(
    payload: PaymentPayload,
    requirements: PaymentRequirements
  ): Promise<SettleResponse> {
    if (requirements.network !== STELLAR_TESTNET_CAIP2) {
      return {
        success: false,
        errorReason: 'UNSUPPORTED_NETWORK_TESTNET_ONLY',
        transaction: '',
        network: requirements.network,
      };
    }
    return this.scheme.settle(payload, requirements);
  }
}

/**
 * x402 V2 Payment Client for ResearchBot using official @x402/stellar@2.34.0.
 * Enforces network, asset, destination, and spending-policy checks BEFORE signing
 * any Soroban authorization entry.
 */
export class OrbitStellarX402Client {
  private readonly clientScheme: ExactStellarClientScheme;
  public readonly payerAddress: string;

  constructor(buyerSecretKey: string, rpcUrl = DEFAULT_TESTNET_RPC_URL) {
    const signer = createEd25519Signer(buyerSecretKey, STELLAR_TESTNET_CAIP2);
    this.payerAddress = signer.address;
    this.clientScheme = new ExactStellarClientScheme(signer, { url: rpcUrl });
  }

  public selectAndValidateRequirement(
    paymentRequired: PaymentRequired,
    policy: SpendingPolicySnapshot
  ): PaymentRequirements {
    if (paymentRequired.x402Version !== X402_VERSION) {
      throw new Error(`Unsupported x402 version: ${paymentRequired.x402Version}`);
    }
    const candidate = paymentRequired.accepts.find(
      (a) => a.scheme === X402_SCHEME_EXACT && a.network === STELLAR_TESTNET_CAIP2
    );
    if (!candidate) {
      throw new Error('No supported stellar:testnet exact payment option offered');
    }
    if (!ALLOWED_TESTNET_ASSETS.has(candidate.asset)) {
      throw new Error(`Rejected unknown/unapproved asset: ${candidate.asset}`);
    }
    if (!validateStellarDestinationAddress(candidate.payTo)) {
      throw new Error(`Invalid destination address: ${candidate.payTo}`);
    }
    if (!/^[1-9][0-9]*$/.test(candidate.amount)) {
      throw new Error(`Invalid integer amount: ${candidate.amount}`);
    }

    const decision = evaluateSpendingPolicy(policy, {
      asset: candidate.asset,
      counterparty: candidate.payTo,
      amount: BigInt(candidate.amount),
    });
    if (!decision.allowed) {
      throw new Error(`Spending policy rejected payment: ${decision.reasons.join(', ')}`);
    }

    return candidate;
  }

  public async createSignedPaymentHeader(
    paymentRequired: PaymentRequired,
    policy: SpendingPolicySnapshot
  ): Promise<{
    headerValue: string;
    payload: PaymentPayload;
    selected: PaymentRequirements;
    challengeId: string;
  }> {
    const selected = this.selectAndValidateRequirement(paymentRequired, policy);
    const partial = await this.clientScheme.createPaymentPayload(X402_VERSION, selected);
    const payload: PaymentPayload = {
      x402Version: X402_VERSION,
      resource: paymentRequired.resource,
      accepted: selected,
      payload: partial.payload,
    };
    const challengeId = createHash('sha256')
      .update(`${paymentRequired.resource.url}:${selected.asset}:${selected.amount}:${selected.payTo}`)
      .digest('hex')
      .slice(0, 32);

    return {
      headerValue: encodeBase64Json(payload),
      payload,
      selected,
      challengeId,
    };
  }
}
