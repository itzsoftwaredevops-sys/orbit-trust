import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Keypair } from '@stellar/stellar-sdk';
import { buildApp } from '../../apps/api/dist/app.js';
import { loadApiConfig } from '../../apps/api/dist/config.js';
import {
  allowJudgeRead,
  JUDGE_PUBLIC_COLUMNS,
  sanitizePhase4EvidenceForJudge,
} from '../../apps/api/dist/judge.js';
import { columns, contracts, payment } from './data.mjs';

const loadJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

test('facilitator guard rejects both valid and malformed credentials before initialization', async () => {
  const prevJudge = process.env.ORBIT_JUDGE_MODE;
  const prevRender = process.env.RENDER;
  const baseCfg = loadApiConfig();
  const ephemeralValidSeed = Keypair.random().secret();
  const malformedSeed = 'not-a-valid-stellar-seed-value-12345';

  try {
    process.env.ORBIT_JUDGE_MODE = '1';
    delete process.env.RENDER;

    await assert.rejects(
      () =>
        buildApp({
          payment: { ...baseCfg.payment, facilitatorSecretKey: ephemeralValidSeed },
        }),
      (err) => {
        assert.equal(err instanceof Error, true);
        assert.equal(err.message, 'Remove the facilitator key in judge mode');
        assert.equal(err.message.includes(ephemeralValidSeed), false);
        return true;
      }
    );

    await assert.rejects(
      () =>
        buildApp({
          payment: { ...baseCfg.payment, facilitatorSecretKey: malformedSeed },
        }),
      (err) => {
        assert.equal(err instanceof Error, true);
        assert.equal(err.message, 'Remove the facilitator key in judge mode');
        assert.equal(err.message.includes(malformedSeed), false);
        return true;
      }
    );

    delete process.env.ORBIT_JUDGE_MODE;
    process.env.RENDER = 'true';
    await assert.rejects(
      () =>
        buildApp({
          payment: { ...baseCfg.payment, facilitatorSecretKey: malformedSeed },
        }),
      (err) => err instanceof Error && err.message === 'Remove the facilitator key in judge mode'
    );
  } finally {
    if (prevJudge === undefined) delete process.env.ORBIT_JUDGE_MODE;
    else process.env.ORBIT_JUDGE_MODE = prevJudge;
    if (prevRender === undefined) delete process.env.RENDER;
    else process.env.RENDER = prevRender;
  }
});

test('all 7 canonical Testnet evidence files reconcile consistently', () => {
  const manifest = loadJson('deployments/testnet/deployment-manifest.json');
  const integration = loadJson('deployments/testnet/integration-evidence.json');
  const phase4 = loadJson('deployments/testnet/phase4-demo-evidence.json');
  const proofEv = loadJson('deployments/testnet/proof-verifier-evidence.json');
  const phase6 = loadJson('deployments/testnet/phase6-payment-evidence.json');
  const phase7 = loadJson('deployments/testnet/phase7-reputation-evidence.json');
  const phase9 = loadJson('deployments/testnet/phase9-reconciliation-evidence.json');

  assert.equal(Object.keys(manifest.contracts).length, 5);
  assert.equal(integration.contracts.agentRegistry, contracts.agentRegistry);
  assert.equal(integration.contracts.policyManager, contracts.policyManager);
  assert.equal(integration.contracts.trustEscrow, contracts.trustEscrow);
  assert.equal(phase4.contracts.agentRegistry, contracts.agentRegistry);
  assert.equal(phase4.contracts.policyManager, contracts.policyManager);
  assert.equal(phase4.contracts.trustEscrow, contracts.trustEscrow);
  assert.equal(proofEv.contractId, contracts.proofVerifier);
  assert.equal(phase7.contractId, contracts.reputationRegistry);

  // Reconcile historical amounts, events, and reputation records
  assert.equal(phase9.dbChecks.indexedContractEvents, 47);
  assert.equal(phase9.dbChecks.confirmedReputationRecords, 3);
  assert.equal(phase4.agreement.amountStroops, '10000000');
  assert.equal(phase6.receipt.amount, '5000000');
  assert.equal(phase6.receipt.transactionHash, payment.txHash);
  assert.equal(phase6.receipt.ledger, payment.ledger);
  assert.equal(
    BigInt(phase4.agreement.amountStroops) + BigInt(phase6.receipt.amount),
    BigInt(phase7.verifiedOnChainSummary.total_settled_amount)
  );
  assert.equal(phase7.verifiedOnChainHistoryCount, 3);

  // Cross-match flagship tx hashes & ledgers
  const p4Tx = phase9.txChecks.find((t) => t.label.startsWith('Phase 4 '));
  assert.equal(p4Tx.txHash, phase4.agreement.releaseTxHash);
  assert.equal(p4Tx.ledger, phase4.agreement.settlementLedger);

  const p5ZkTx = phase9.txChecks.find((t) => t.label.startsWith('Phase 5 '));
  assert.equal(p5ZkTx.txHash, proofEv.onChainVerifications.groth16Bn254.txHash);
  assert.equal(p5ZkTx.ledger, proofEv.onChainVerifications.groth16Bn254.ledger);
  assert.equal(proofEv.onChainVerificationCount, 3);

  const p7Tx = phase9.txChecks.find((t) => t.label.startsWith('Phase 7 '));
  assert.equal(p7Tx.txHash, phase7.transactions.recordCompletion.txHash);
  assert.equal(p7Tx.ledger, phase7.transactions.recordCompletion.ledger);
});

test('judge public column projections match snapshot allowlist and sanitize Phase 4 evidence', () => {
  const forbidden = /(user_id|metadata_uri|password|token|secret|xdr|payload_json|raw_requirements|raw_settlement|email)/i;
  for (const [table, sqlCols] of Object.entries(JUDGE_PUBLIC_COLUMNS)) {
    const apiCols = sqlCols.split(',').map((s) => s.trim());
    assert.deepEqual(apiCols, columns(table), `Column mismatch for ${table}`);
    for (const c of apiCols) {
      assert.equal(forbidden.test(c), false, `Forbidden column ${table}.${c}`);
    }
  }

  assert.equal(allowJudgeRead('GET', '/api/v1/agent-runtime/demo-evidence'), true);
  assert.equal(allowJudgeRead('POST', '/api/v1/agent-runtime/demo-evidence'), false);

  const rawPhase4 = loadJson('deployments/testnet/phase4-demo-evidence.json');
  const sanitized = sanitizePhase4EvidenceForJudge(rawPhase4);
  assert.equal('metadataUri' in sanitized.buyer, false);
  assert.equal('metadataUri' in sanitized.provider, false);
  assert.equal('storageUri' in sanitized.evidence, false);
  assert.equal('envelope' in sanitized.evidence, false);
  assert.equal(sanitized.buyer.name, 'ResearchBot');
  assert.equal(sanitized.provider.name, 'DataAgent');
  assert.equal(sanitized.agreement.amountStroops, '10000000');
  assert.equal(sanitized.steps.length, rawPhase4.steps.length);
  assert.equal(JSON.stringify(sanitized).includes('local://'), false);
});
