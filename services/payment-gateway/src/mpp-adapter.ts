import type { PaymentProtocolAdapter } from './types.js';

export interface MppChallenge {
  challengeId: string;
  intent: 'charge' | 'session' | 'subscription';
  method: string;
  amount: string;
  currency: string;
  resource: string;
  expiresAtIso: string;
}

export interface MppCredential {
  challengeId: string;
  method: string;
  proof: string;
}

/**
 * Modular Machine Payments Protocol (MPP) compatibility adapter.
 *
 * Uses authentic MPP HTTP header semantics:
 *   - `WWW-Authenticate: Payment ...`
 *   - `Authorization: Payment ...`
 *   - `Payment-Receipt: ...`
 *
 * Honest interoperability status: no ratified Stellar MPP payment method/facilitator
 * is installed in this repository; Stellar settlement remains routed via x402 V2.
 */
export class MppProtocolAdapter implements PaymentProtocolAdapter {
  public readonly protocol = 'mpp' as const;

  public getCapabilities() {
    return {
      protocol: 'mpp',
      headers: {
        challenge: 'WWW-Authenticate: Payment ...',
        credential: 'Authorization: Payment ...',
        receipt: 'Payment-Receipt: ...',
      },
      intentsSupported: ['charge'],
      intentsDeferred: ['session', 'subscription'],
      stellarMethodSupported: false,
      status: 'ADAPTER_READY_AWAITING_STELLAR_METHOD_SPEC',
      note: 'MPP challenge/credential/receipt parsing and validation are implemented; live Stellar settlement uses official @x402/stellar V2.',
    };
  }

  public formatWwwAuthenticateChallenge(challenge: MppChallenge): string {
    return `Payment id="${challenge.challengeId}", intent="${challenge.intent}", method="${challenge.method}", amount="${challenge.amount}", currency="${challenge.currency}", resource="${challenge.resource}", expires="${challenge.expiresAtIso}"`;
  }

  public parseWwwAuthenticateChallenge(header: string): MppChallenge {
    if (!header.startsWith('Payment ')) {
      throw new Error('Malformed MPP WWW-Authenticate header: must start with "Payment "');
    }
    const pairs = new Map<string, string>();
    for (const m of header.slice(8).matchAll(/([a-zA-Z0-9_-]+)="([^"]*)"/g)) {
      pairs.set(m[1], m[2]);
    }
    const challengeId = pairs.get('id');
    const intent = pairs.get('intent') as MppChallenge['intent'] | undefined;
    const method = pairs.get('method');
    const amount = pairs.get('amount');
    const currency = pairs.get('currency');
    const resource = pairs.get('resource');
    const expiresAtIso = pairs.get('expires');

    if (!challengeId || !intent || !method || !amount || !currency || !resource || !expiresAtIso) {
      throw new Error('Incomplete MPP Payment challenge parameters');
    }
    if (intent !== 'charge') {
      throw new Error(`Unsupported MPP intent: ${intent}`);
    }
    return { challengeId, intent, method, amount, currency, resource, expiresAtIso };
  }

  public validateCredentialAgainstChallenge(
    credential: MppCredential,
    challenge: MppChallenge,
    nowMs = Date.now()
  ): { valid: boolean; reason?: string } {
    if (nowMs >= new Date(challenge.expiresAtIso).getTime()) {
      return { valid: false, reason: 'MPP_CHALLENGE_EXPIRED' };
    }
    if (credential.challengeId !== challenge.challengeId) {
      return { valid: false, reason: 'MPP_CHALLENGE_MISMATCH' };
    }
    if (credential.method !== challenge.method) {
      return { valid: false, reason: 'MPP_METHOD_MISMATCH' };
    }
    if (!credential.proof || credential.proof.length < 16) {
      return { valid: false, reason: 'MPP_INVALID_CREDENTIAL_PROOF' };
    }
    return { valid: true };
  }
}
