#!/usr/bin/env node
/**
 * ORBIT TRUST — Phase 7 Live Testnet ReputationRegistry Indexer, Replay & API E2E Verification
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import { StellarEventIndexer } from '../services/event-indexer/dist/index.js';
import { computeReputationScore } from '../packages/shared/dist/index.js';
import { buildApp } from '../apps/api/dist/app.js';

const { Pool } = pg;
const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://orbit:orbit_dev_password@127.0.0.1:5433/orbit_trust';
const EVIDENCE_PATH = resolve(process.cwd(), 'deployments/testnet/phase7-reputation-evidence.json');
const PHASE4_PATH = resolve(process.cwd(), 'deployments/testnet/phase4-demo-evidence.json');
const PHASE6_PATH = resolve(process.cwd(), 'deployments/testnet/phase6-payment-evidence.json');

async function main() {
  const evidence = JSON.parse(readFileSync(EVIDENCE_PATH, 'utf8'));
  const phase4 = JSON.parse(readFileSync(PHASE4_PATH, 'utf8'));
  const phase6 = JSON.parse(readFileSync(PHASE6_PATH, 'utf8'));

  const target = {
    contractId: evidence.contractId,
    contractName: 'ReputationRegistry',
    defaultStartLedger: Math.max(1, Number(evidence.transactions.deploy.ledger) - 1),
  };

  // 1. Live Testnet backfill of ReputationRegistry events
  const tBackfillStart = Date.now();
  const indexer = new StellarEventIndexer({ databaseUrl: DATABASE_URL, targets: [target] });
  const [firstRun] = await indexer.runOnce(target.defaultStartLedger);
  const backfillMs = Date.now() - tBackfillStart;
  console.log('First indexer run:', JSON.stringify(firstRun));
  assert.ok(firstRun.fetchedCount >= 6, `Expected >= 6 ReputationRegistry events, got ${firstRun.fetchedCount}`);

  // 2. Replay exact same ledger range -> must insert ZERO duplicates
  const [replayRun] = await indexer.runOnce(target.defaultStartLedger);
  console.log('Replay indexer run:', JSON.stringify(replayRun));
  assert.equal(replayRun.insertedCount, 0, 'Replay must insert 0 duplicate events');
  assert.equal(replayRun.duplicatesSkipped, replayRun.fetchedCount, 'All replayed events must be skipped as duplicates');
  await indexer.close();

  // 3. Synchronize verified on-chain ReputationRegistry records into PostgreSQL projection tables
  const pool = new Pool({ connectionString: DATABASE_URL });
  const providerAgent = phase4.provider.agentIdHex;
  const buyerAgent = phase4.buyer.agentIdHex;

  try {
    await pool.query(
      `INSERT INTO reputation_issuers (network, contract_id, issuer_address, status, allowed_sources_mask, tx_hash, ledger_sequence)
       VALUES ('testnet', $1, $2, 'ACTIVE', 127, $3, $4)
       ON CONFLICT (network, contract_id, issuer_address) DO UPDATE SET
         status = 'ACTIVE', allowed_sources_mask = 127, updated_at = NOW()`,
      [
        evidence.contractId,
        evidence.authorizedIssuerPublicKey,
        evidence.transactions.registerIssuer.txHash,
        evidence.transactions.registerIssuer.ledger,
      ]
    );

    const rowsToSync = [
      {
        recordId: evidence.transactions.recordCompletion.recordId,
        sourceType: 'ESCROW_AGREEMENT',
        sourceId: evidence.transactions.recordCompletion.sourceAgreementId,
        outcome: 'COMPLETED',
        evidenceHash: phase4.evidence.commitmentHash,
        amount: evidence.transactions.recordCompletion.amountStroops,
        txHash: evidence.transactions.recordCompletion.txHash,
        ledger: evidence.transactions.recordCompletion.ledger,
      },
      {
        recordId: evidence.transactions.recordPaymentSettlement.recordId,
        sourceType: 'PAYMENT_SETTLEMENT',
        sourceId: evidence.transactions.recordPaymentSettlement.sourcePaymentTxHash,
        outcome: 'SETTLED',
        evidenceHash: phase6.deliveredResource.contentHash,
        amount: evidence.transactions.recordPaymentSettlement.amountStroops,
        txHash: evidence.transactions.recordPaymentSettlement.txHash,
        ledger: evidence.transactions.recordPaymentSettlement.ledger,
      },
      {
        recordId: evidence.transactions.recordDisputeOutcome.recordId,
        sourceType: 'DISPUTE_RESOLUTION',
        sourceId: evidence.transactions.recordDisputeOutcome.sourceId,
        outcome: 'RESOLVED_FOR_PROVIDER',
        evidenceHash: phase4.evidence.commitmentHash,
        amount: '0',
        txHash: evidence.transactions.recordDisputeOutcome.txHash,
        ledger: evidence.transactions.recordDisputeOutcome.ledger,
      },
    ];

    for (const r of rowsToSync) {
      await pool.query(
        `INSERT INTO reputation_records (
           record_id_hex, network, contract_id, agent_id_hex, counterparty_id_hex,
           source_type, source_id_hex, outcome, evidence_hash_hex, amount_stroops,
           issuer_address, tx_hash, ledger_sequence, verification_status
         ) VALUES ($1,'testnet',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'CONFIRMED')
         ON CONFLICT (record_id_hex) DO NOTHING`,
        [
          r.recordId,
          evidence.contractId,
          providerAgent,
          buyerAgent,
          r.sourceType,
          r.sourceId,
          r.outcome,
          r.evidenceHash,
          r.amount,
          evidence.authorizedIssuerPublicKey,
          r.txHash,
          r.ledger,
        ]
      );
    }

    const tScoreStart = Date.now();
    const score = computeReputationScore(
      providerAgent,
      rowsToSync.map((r) => ({
        recordIdHex: r.recordId,
        agentIdHex: providerAgent,
        counterpartyIdHex: buyerAgent,
        sourceType: r.sourceType,
        sourceIdHex: r.sourceId,
        outcome: r.outcome,
        evidenceHashHex: r.evidenceHash,
        amountStroops: BigInt(r.amount),
        issuerAddress: evidence.authorizedIssuerPublicKey,
        ledgerSequence: r.ledger,
        verificationStatus: 'CONFIRMED',
      }))
    );
    const scoreMs = Date.now() - tScoreStart;

    await pool.query(
      `INSERT INTO reputation_score_snapshots (
         agent_id_hex, score_version, composite_score_bps, confidence_tier,
         anti_sybil_classification, verified_record_count, unique_counterparties,
         components_json, flags_json
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb)`,
      [
        providerAgent,
        score.scoreVersion,
        score.compositeScoreBps,
        score.confidenceTier,
        score.antiSybilClassification,
        score.verifiedRecordCount,
        score.uniqueCounterparties,
        JSON.stringify(score.components),
        JSON.stringify(score.flags),
      ]
    );

    // 4. Verify live API endpoints against synced PostgreSQL + live Testnet RPC
    const built = await buildApp({ databaseUrl: DATABASE_URL });
    try {
      const rProfile = await built.app.inject({
        method: 'GET',
        url: `/api/v1/reputation/agents/${providerAgent}`,
      });
      assert.equal(rProfile.statusCode, 200);
      const profileBody = rProfile.json();
      assert.equal(profileBody.data.score.verifiedRecordCount, 3);
      assert.equal(profileBody.data.score.confidenceTier, 'MODERATE_CONFIDENCE');

      const rVerify = await built.app.inject({
        method: 'GET',
        url: `/api/v1/reputation/records/${rowsToSync[0].recordId}/verify`,
      });
      assert.equal(rVerify.statusCode, 200);
      assert.equal(rVerify.json().data.verifiedOnChain, true);

      const rLeader = await built.app.inject({
        method: 'GET',
        url: '/api/v1/reputation/leaderboard?minRecords=1',
      });
      assert.equal(rLeader.statusCode, 200);
      assert.ok(rLeader.json().data.length >= 1);

      const rAnalytics = await built.app.inject({
        method: 'GET',
        url: '/api/v1/reputation/analytics',
      });
      assert.equal(rAnalytics.statusCode, 200);
      assert.ok(rAnalytics.json().data.totalVerifiedRecords >= 3);
    } finally {
      await built.app.close();
    }

    evidence.indexerVerification = {
      firstRun,
      replayRun,
      backfillMs,
      zeroDuplicatesOnReplay: replayRun.insertedCount === 0,
    };
    evidence.derivedScoreSnapshot = score;
    evidence.scoreCalculationMs = scoreMs;
    writeFileSync(EVIDENCE_PATH, `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
    console.log(`Updated ${EVIDENCE_PATH} with indexer replay & score snapshot (${score.compositeScoreBps} bps, ${score.confidenceTier})`);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Phase 7 indexer/API verification failed:', err);
  process.exit(1);
});
