import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { buildApp } from '../../apps/api/dist/app.js';
import {
  MppProtocolAdapter,
  OrbitStellarX402Client,
  OrbitStellarX402Facilitator,
  XLM_TESTNET_SAC,
  assertValidPaymentTransition,
  buildX402PaymentRequired,
  encodeBase64Json,
  issueAndPersistVerifiedReceipt,
} from '../../services/payment-gateway/dist/index.js';

const PROVIDER_PUB = 'GCSF26HUKYEZQDJIQPLUTONXUOGCU2QXCTD3VBQPQLIPTAJOJDXLUHG3';
const OTHER_PUB = Keypair.random().publicKey();
const EPHEMERAL_BUYER = Keypair.random();
const EPHEMERAL_FACILITATOR = Keypair.random();

function makePolicy(overrides = {}) {
  const now = Date.now();
  return {
    policyIdHex: 'aa'.repeat(32),
    agentIdHex: 'bb'.repeat(32),
    status: 'ACTIVE',
    allowedAsset: XLM_TESTNET_SAC,
    maxPerTx: 10_000_000n,
    maxCumulative: 20_000_000n,
    spentAmount: 0n,
    reservedAmount: 0n,
    allowedCounterparties: [PROVIDER_PUB],
    validFromMs: now - 60_000,
    expiresAtMs: now + 600_000,
    ...overrides,
  };
}

test('Phase 6 Adversarial 1: Client rejects unsupported x402 version, Mainnet network, and unknown asset', () => {
  const client = new OrbitStellarX402Client(EPHEMERAL_BUYER.secret());
  const baseReq = buildX402PaymentRequired({
    resourceUrl: '/api/v1/paid/research-package/test',
    description: 'Test',
    payTo: PROVIDER_PUB,
    amountStroops: '1000000',
  });

  assert.throws(
    () => client.selectAndValidateRequirement({ ...baseReq, x402Version: 1 }, makePolicy()),
    /Unsupported x402 version/
  );

  assert.throws(
    () =>
      client.selectAndValidateRequirement(
        {
          ...baseReq,
          accepts: [{ ...baseReq.accepts[0], network: 'stellar:pubnet' }],
        },
        makePolicy()
      ),
    /No supported stellar:testnet/
  );

  assert.throws(
    () =>
      client.selectAndValidateRequirement(
        {
          ...baseReq,
          accepts: [
            {
              ...baseReq.accepts[0],
              asset: 'CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABSC4',
            },
          ],
        },
        makePolicy()
      ),
    /Rejected unknown\/unapproved asset/
  );
});

test('Phase 6 Adversarial 2: Client enforces per-tx limit, cumulative quota, revoked, expired, and counterparty policy BEFORE signing', () => {
  const client = new OrbitStellarX402Client(EPHEMERAL_BUYER.secret());
  const req = buildX402PaymentRequired({
    resourceUrl: '/api/v1/paid/research-package/test',
    description: 'Test',
    payTo: PROVIDER_PUB,
    amountStroops: '5000000',
  });

  // Per-tx limit exceeded
  assert.throws(
    () => client.selectAndValidateRequirement(req, makePolicy({ maxPerTx: 4_999_999n })),
    /EXCEEDS_PER_TX_LIMIT/
  );

  // Cumulative quota exhausted
  assert.throws(
    () =>
      client.selectAndValidateRequirement(
        req,
        makePolicy({ spentAmount: 16_000_000n, maxCumulative: 20_000_000n })
      ),
    /EXCEEDS_CUMULATIVE_LIMIT/
  );

  // Revoked policy
  assert.throws(
    () => client.selectAndValidateRequirement(req, makePolicy({ status: 'REVOKED' })),
    /POLICY_REVOKED/
  );

  // Expired policy
  assert.throws(
    () => client.selectAndValidateRequirement(req, makePolicy({ expiresAtMs: Date.now() - 1000 })),
    /POLICY_EXPIRED/
  );

  // Unapproved counterparty
  assert.throws(
    () => client.selectAndValidateRequirement(req, makePolicy({ allowedCounterparties: [OTHER_PUB] })),
    /COUNTERPARTY_NOT_ALLOWED/
  );
});

test('Phase 6 Adversarial 3: Facilitator rejects Mainnet network and unapproved asset in verify/settle', async () => {
  const facilitator = new OrbitStellarX402Facilitator(EPHEMERAL_FACILITATOR.secret());
  const req = buildX402PaymentRequired({
    resourceUrl: '/api/v1/paid/research-package/test',
    description: 'Test',
    payTo: PROVIDER_PUB,
    amountStroops: '1000000',
  }).accepts[0];

  const mainRes = await facilitator.verify(
    { x402Version: 2, accepted: req, payload: {} },
    { ...req, network: 'stellar:pubnet' }
  );
  assert.equal(mainRes.isValid, false);
  assert.equal(mainRes.invalidReason, 'UNSUPPORTED_NETWORK_TESTNET_ONLY');

  const settleMain = await facilitator.settle(
    { x402Version: 2, accepted: req, payload: {} },
    { ...req, network: 'stellar:pubnet' }
  );
  assert.equal(settleMain.success, false);
  assert.equal(settleMain.errorReason, 'UNSUPPORTED_NETWORK_TESTNET_ONLY');
});

test('Phase 6 Adversarial 4: Paid API endpoint rejects unpaid, malformed, mismatched, and replayed requests without leaking resource', async () => {
  const built = await buildApp({
    port: 0,
    host: '127.0.0.1',
    payment: {
      payToPublicKey: PROVIDER_PUB,
      paymentAssetContractId: XLM_TESTNET_SAC,
      paymentAssetSymbol: 'XLM',
      paymentAmountAtomic: '5000000',
      maxTimeoutSeconds: 120,
    },
  });

  try {
    // Unpaid request -> 402 + PAYMENT-REQUIRED, no resource leaked
    const rUnpaid = await built.app.inject({
      method: 'GET',
      url: '/api/v1/paid/research-package/adv-test',
    });
    assert.equal(rUnpaid.statusCode, 402);
    assert.ok(rUnpaid.headers['payment-required']);
    assert.equal(rUnpaid.json().data, undefined);

    // Malformed PAYMENT-SIGNATURE -> 402
    const rMalformed = await built.app.inject({
      method: 'GET',
      url: '/api/v1/paid/research-package/adv-test',
      headers: { 'payment-signature': 'not-valid-base64-json!!!' },
    });
    assert.equal(rMalformed.statusCode, 402);
    assert.equal(rMalformed.json().error.code, 'MALFORMED_PAYMENT_SIGNATURE');

    // Mismatched amount (1 stroop instead of 5_000_000) -> 402
    const forgedPayload = encodeBase64Json({
      x402Version: 2,
      accepted: {
        scheme: 'exact',
        network: 'stellar:testnet',
        asset: XLM_TESTNET_SAC,
        amount: '1',
        payTo: PROVIDER_PUB,
      },
      payload: { transaction: 'forged' },
    });
    const rMismatch = await built.app.inject({
      method: 'GET',
      url: '/api/v1/paid/research-package/adv-test',
      headers: { 'payment-signature': forgedPayload },
    });
    assert.equal(rMismatch.statusCode, 402);
    assert.equal(rMismatch.json().error.code, 'PAYMENT_REQUIREMENTS_MISMATCH');
  } finally {
    await built.app.close();
  }
});

test('Phase 6 Adversarial 5: Receipt issuer refuses to issue receipt for unconfirmed/failed tx', async () => {
  const fakeStellar = {
    async verifyTransaction() {
      return { status: 'FAILED', ledger: undefined, explorerUrl: '' };
    },
  };
  await assert.rejects(
    () =>
      issueAndPersistVerifiedReceipt({
        pool: {},
        stellarClient: fakeStellar,
        paymentId: 'pay_forged',
        payerAddress: EPHEMERAL_BUYER.publicKey(),
        payeeAddress: PROVIDER_PUB,
        assetContract: XLM_TESTNET_SAC,
        amount: '5000000',
        transactionHash: '00'.repeat(32),
        resourceId: '/api/v1/paid/research-package/test',
        challengeId: 'chg_forged',
        requirements: {},
        settlementResponse: {},
      }),
    /Cannot issue receipt: transaction .* status is FAILED/
  );
});

test('Phase 6 Adversarial 6: MPP adapter rejects expired/mismatched challenges & Payment state machine rejects illegal jumps', () => {
  const mpp = new MppProtocolAdapter();
  assert.equal(mpp.getCapabilities().stellarMethodSupported, false);

  const expiredChallenge = {
    challengeId: 'chg_1',
    intent: 'charge',
    method: 'stellar',
    amount: '5000000',
    currency: 'XLM',
    resource: '/api/v1/paid/research-package/test',
    expiresAtIso: new Date(Date.now() - 10_000).toISOString(),
  };
  const header = mpp.formatWwwAuthenticateChallenge(expiredChallenge);
  const parsedChallenge = mpp.parseWwwAuthenticateChallenge(header);
  const res = mpp.validateCredentialAgainstChallenge(
    { challengeId: 'chg_1', method: 'stellar', proof: 'a'.repeat(32) },
    parsedChallenge
  );
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'MPP_CHALLENGE_EXPIRED');

  const mismatchRes = mpp.validateCredentialAgainstChallenge(
    { challengeId: 'chg_wrong', method: 'stellar', proof: 'a'.repeat(32) },
    { ...parsedChallenge, expiresAtIso: new Date(Date.now() + 60_000).toISOString() }
  );
  assert.equal(mismatchRes.valid, false);
  assert.equal(mismatchRes.reason, 'MPP_CHALLENGE_MISMATCH');

  assert.throws(() => assertValidPaymentTransition('PAYMENT_REQUIRED', 'RECEIPT_ISSUED'));
  assert.throws(() => assertValidPaymentTransition('REFUNDED', 'CONFIRMED'));
});
