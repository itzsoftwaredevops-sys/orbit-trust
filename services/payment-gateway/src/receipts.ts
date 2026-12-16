import { createHash } from 'node:crypto';
import type pg from 'pg';
import type { OrbitStellarClient } from '@orbit-trust/stellar-client';
import type { VerifiablePaymentReceipt } from './types.js';

export function buildDeterministicReceiptId(
  network: 'stellar:testnet',
  transactionHash: string,
  resourceId: string
): string {
  const hash = createHash('sha256')
    .update(`${network}:${transactionHash.toLowerCase()}:${resourceId}`)
    .digest('hex');
  return `rcpt_${hash.slice(0, 32)}`;
}

/**
 * Independently verifies a Stellar transaction via Soroban RPC and atomically persists
 * the payment intent, immutable receipt, and reconciliation event in PostgreSQL.
 */
export async function issueAndPersistVerifiedReceipt(params: {
  pool: pg.Pool;
  stellarClient: OrbitStellarClient;
  paymentId: string;
  payerAddress: string;
  payeeAddress: string;
  assetContract: string;
  amount: string;
  transactionHash: string;
  resourceId: string;
  challengeId: string;
  requirements: unknown;
  settlementResponse: unknown;
}): Promise<VerifiablePaymentReceipt> {
  let verified = await params.stellarClient.verifyTransaction(params.transactionHash);
  for (let attempt = 0; attempt < 8 && verified.status === 'NOT_FOUND'; attempt++) {
    await new Promise((r) => setTimeout(r, 1000));
    verified = await params.stellarClient.verifyTransaction(params.transactionHash);
  }
  if (verified.status !== 'SUCCESS' || !verified.ledger) {
    throw new Error(
      `Cannot issue receipt: transaction ${params.transactionHash} status is ${verified.status}`
    );
  }

  const nowIso = new Date().toISOString();
  const confirmedAt = verified.createdAt
    ? new Date(verified.createdAt * 1000).toISOString()
    : nowIso;
  const receiptId = buildDeterministicReceiptId(
    'stellar:testnet',
    params.transactionHash,
    params.resourceId
  );

  const receipt: VerifiablePaymentReceipt = {
    schemaVersion: '1.0',
    receiptId,
    paymentId: params.paymentId,
    protocol: 'x402',
    protocolVersion: 2,
    scheme: 'exact',
    network: 'stellar:testnet',
    payerAddress: params.payerAddress,
    payeeAddress: params.payeeAddress,
    assetContract: params.assetContract,
    amount: params.amount,
    decimals: 7,
    transactionHash: params.transactionHash.toLowerCase(),
    ledger: verified.ledger,
    settlementStatus: 'CONFIRMED',
    resourceId: params.resourceId,
    challengeId: params.challengeId,
    createdAt: nowIso,
    confirmedAt,
    verificationMethod: 'stellar-rpc',
    explorerUrl: verified.explorerUrl,
  };

  const client = await params.pool.connect();
  try {
    await client.query('BEGIN');
    const intentRes = await client.query<{ id: string }>(
      `INSERT INTO payment_intents (
         payment_id, protocol, protocol_version, scheme, network,
         payer_address, payee_address, asset_contract, amount, decimals,
         resource_id, challenge_id, status, tx_hash, ledger_sequence,
         requirements_json, settlement_json
       ) VALUES ($1,'x402',2,'exact','stellar:testnet',$2,$3,$4,$5,7,$6,$7,'RECEIPT_ISSUED',$8,$9,$10::jsonb,$11::jsonb)
       ON CONFLICT (payment_id) DO UPDATE SET
         status = 'RECEIPT_ISSUED',
         tx_hash = EXCLUDED.tx_hash,
         ledger_sequence = EXCLUDED.ledger_sequence,
         updated_at = NOW()
       RETURNING id`,
      [
        params.paymentId,
        params.payerAddress,
        params.payeeAddress,
        params.assetContract,
        params.amount,
        params.resourceId,
        params.challengeId,
        params.transactionHash.toLowerCase(),
        verified.ledger,
        JSON.stringify(params.requirements ?? {}),
        JSON.stringify(params.settlementResponse ?? {}),
      ]
    );
    const intentUuid = intentRes.rows[0].id;

    await client.query(
      `INSERT INTO payment_receipts (
         receipt_id, payment_intent_id, protocol, protocol_version, scheme, network,
         payer_address, payee_address, asset_contract, amount, decimals,
         transaction_hash, ledger_sequence, settlement_status, resource_id, challenge_id,
         verification_method, receipt_json, confirmed_at
       ) VALUES ($1,$2,'x402',2,'exact','stellar:testnet',$3,$4,$5,$6,7,$7,$8,'CONFIRMED',$9,$10,'stellar-rpc',$11::jsonb,$12)
       ON CONFLICT (receipt_id) DO NOTHING`,
      [
        receiptId,
        intentUuid,
        params.payerAddress,
        params.payeeAddress,
        params.assetContract,
        params.amount,
        params.transactionHash.toLowerCase(),
        verified.ledger,
        params.resourceId,
        params.challengeId,
        JSON.stringify(receipt),
        confirmedAt,
      ]
    );

    await client.query(
      `INSERT INTO payment_reconciliation_events (
         payment_intent_id, previous_status, new_status, rpc_status, ledger_sequence, notes
       ) VALUES ($1, 'SUBMITTED', 'RECEIPT_ISSUED', 'SUCCESS', $2, 'Verified via Soroban RPC getTransaction')`,
      [intentUuid, verified.ledger]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return receipt;
}
