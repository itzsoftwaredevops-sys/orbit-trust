import assert from 'node:assert/strict';
import test from 'node:test';
import { Keypair } from '@orbit-trust/stellar-client';
import {
  MppProtocolAdapter,
  OrbitStellarX402Client,
  XLM_TESTNET_SAC,
  assertValidPaymentTransition,
  buildDeterministicReceiptId,
  buildX402PaymentRequired,
  decodeBase64Json,
  encodeBase64Json,
} from './index.js';

test('Payment state machine enforces strict transition invariants', () => {
  assertValidPaymentTransition('DISCOVERED', 'REQUIREMENTS_RECEIVED');
  assertValidPaymentTransition('AUTHORIZED', 'SUBMITTED');
  assertValidPaymentTransition('SUBMITTED', 'CONFIRMED');
  assertValidPaymentTransition('CONFIRMED', 'RECEIPT_ISSUED');

  // AUTHORIZED cannot jump directly to CONFIRMED or RECEIPT_ISSUED
  assert.throws(() => assertValidPaymentTransition('AUTHORIZED', 'CONFIRMED'));
  assert.throws(() => assertValidPaymentTransition('SUBMITTED', 'RECEIPT_ISSUED'));
  assert.throws(() => assertValidPaymentTransition('REJECTED', 'CONFIRMED'));
});

test('x402 V2 client enforces Testnet-only network, asset, and spending policy before signing', () => {
  const buyerKp = Keypair.random();
  const providerKp = Keypair.random();
  const client = new OrbitStellarX402Client(buyerKp.secret());

  const req = buildX402PaymentRequired({
    resourceUrl: 'http://localhost:4000/api/v1/paid/research-package/stellar-p30',
    description: 'Structured Research Package',
    payTo: providerKp.publicKey(),
    amountStroops: '5000000', // 0.5 XLM
  });

  // Base64 header round-trip
  const encoded = encodeBase64Json(req);
  const decoded = decodeBase64Json<typeof req>(encoded);
  assert.equal(decoded.x402Version, 2);
  assert.equal(decoded.accepts[0].network, 'stellar:testnet');

  const activePolicy = {
    policyIdHex: '11'.repeat(32),
    agentIdHex: '22'.repeat(32),
    status: 'ACTIVE' as const,
    allowedAsset: XLM_TESTNET_SAC,
    maxPerTx: 10_000_000n,
    maxCumulative: 20_000_000n,
    spentAmount: 0n,
    reservedAmount: 0n,
    allowedCounterparties: [providerKp.publicKey()],
    validFromMs: 1_000,
    expiresAtMs: Date.now() + 60_000,
  };

  // Valid within policy
  const selected = client.selectAndValidateRequirement(req, activePolicy);
  assert.equal(selected.amount, '5000000');

  // Exceeds per-tx limit -> rejected
  assert.throws(
    () =>
      client.selectAndValidateRequirement(
        buildX402PaymentRequired({
          resourceUrl: 'http://localhost:4000/api/v1/paid/research-package/expensive',
          description: 'Too expensive',
          payTo: providerKp.publicKey(),
          amountStroops: '15000000',
        }),
        activePolicy
      ),
    /EXCEEDS_PER_TX_LIMIT/
  );

  // Revoked policy -> rejected
  assert.throws(
    () => client.selectAndValidateRequirement(req, { ...activePolicy, status: 'REVOKED' }),
    /POLICY_REVOKED/
  );

  // Mainnet/pubnet requirement -> rejected
  const pubnetReq = structuredClone(req);
  pubnetReq.accepts[0].network = 'stellar:pubnet';
  assert.throws(
    () => client.selectAndValidateRequirement(pubnetReq, activePolicy),
    /No supported stellar:testnet/
  );
});

test('MPP adapter parses authentic Payment headers, rejects expired/mismatched challenges, and reports honest Stellar status', () => {
  const mpp = new MppProtocolAdapter();
  const caps = mpp.getCapabilities();
  assert.equal(caps.protocol, 'mpp');
  assert.equal(caps.stellarMethodSupported, false);

  const challenge = {
    challengeId: 'chg-001',
    intent: 'charge' as const,
    method: 'tempo',
    amount: '1000000',
    currency: 'USDC',
    resource: '/api/v1/paid/research-package/mpp',
    expiresAtIso: new Date(Date.now() + 60_000).toISOString(),
  };
  const header = mpp.formatWwwAuthenticateChallenge(challenge);
  assert.ok(header.startsWith('Payment '));
  const parsed = mpp.parseWwwAuthenticateChallenge(header);
  assert.equal(parsed.challengeId, 'chg-001');

  // Mismatched challenge ID rejected
  const mismatch = mpp.validateCredentialAgainstChallenge(
    { challengeId: 'chg-other', method: 'tempo', proof: '0123456789abcdef0123' },
    parsed
  );
  assert.equal(mismatch.valid, false);
  assert.equal(mismatch.reason, 'MPP_CHALLENGE_MISMATCH');

  // Expired challenge rejected
  const expired = mpp.validateCredentialAgainstChallenge(
    { challengeId: 'chg-001', method: 'tempo', proof: '0123456789abcdef0123' },
    parsed,
    Date.now() + 120_000
  );
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'MPP_CHALLENGE_EXPIRED');

  // Deterministic receipt ID
  const id1 = buildDeterministicReceiptId('stellar:testnet', 'ab'.repeat(32), '/res/1');
  const id2 = buildDeterministicReceiptId('stellar:testnet', 'ab'.repeat(32), '/res/1');
  assert.equal(id1, id2);
});
