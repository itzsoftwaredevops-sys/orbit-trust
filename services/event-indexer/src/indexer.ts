import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import {
  OrbitStellarClient,
  StructuredLogger,
  validateContractId,
} from '@orbit-trust/stellar-client';
import { decodeSorobanEvent, type RawSorobanEventInput } from './decoder.js';

const { Pool } = pg;

export interface IndexedContractTarget {
  contractId: string;
  contractName: string;
  defaultStartLedger: number;
}

export interface IndexerRunSummary {
  contractName: string;
  contractId: string;
  startLedger: number;
  endLedger: number;
  fetchedCount: number;
  insertedCount: number;
  duplicatesSkipped: number;
  verifiedTxCount: number;
}

export function loadContractTargetsFromManifest(
  manifestPath = resolve(process.cwd(), 'deployments/testnet/deployment-manifest.json')
): IndexedContractTarget[] {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    contracts: Record<
      string,
      { contractId: string; contractName: string; deploymentLedger: number }
    >;
  };

  return Object.values(manifest.contracts).map((c) => ({
    contractId: validateContractId(c.contractId, c.contractName),
    contractName: c.contractName,
    defaultStartLedger: Math.max(1, Number(c.deploymentLedger) - 1),
  }));
}

export class StellarEventIndexer {
  private readonly pool: pg.Pool;
  private readonly stellarClient: OrbitStellarClient;
  private readonly logger: StructuredLogger;
  private readonly targets: IndexedContractTarget[];
  private stopped = false;

  constructor(params: {
    databaseUrl: string;
    targets: IndexedContractTarget[];
    stellarClient?: OrbitStellarClient;
    logger?: StructuredLogger;
  }) {
    this.pool = new Pool({ connectionString: params.databaseUrl, max: 10 });
    this.targets = params.targets;
    this.stellarClient = params.stellarClient ?? new OrbitStellarClient();
    this.logger = params.logger ?? new StructuredLogger('event-indexer');
  }

  public stop(): void {
    this.stopped = true;
  }

  public async close(): Promise<void> {
    await this.pool.end();
  }

  /**
   * Indexes all configured contracts once, advancing each contract's cursor
   * strictly inside the same database transaction that persists its events.
   */
  public async runOnce(overrideStartLedger?: number): Promise<IndexerRunSummary[]> {
    const summaries: IndexerRunSummary[] = [];
    for (const target of this.targets) {
      if (this.stopped) break;
      const summary = await this.indexContract(target, overrideStartLedger);
      summaries.push(summary);
    }
    return summaries;
  }

  public async indexContract(
    target: IndexedContractTarget,
    overrideStartLedger?: number
  ): Promise<IndexerRunSummary> {
    const latestLedgerInfo = await this.stellarClient.getLatestLedger();
    const latestLedger = latestLedgerInfo.sequence;

    // 1. Read last committed cursor (or initialize at deployment ledger)
    const cursorRes = await this.pool.query<{
      last_processed_ledger: string;
      last_paging_token: string | null;
    }>(
      `SELECT last_processed_ledger, last_paging_token
       FROM indexer_cursors
       WHERE network = 'testnet' AND contract_id = $1`,
      [target.contractId]
    );

    const committedLedger =
      cursorRes.rows.length > 0
        ? Number(cursorRes.rows[0].last_processed_ledger)
        : target.defaultStartLedger;

    const startLedger =
      overrideStartLedger !== undefined
        ? overrideStartLedger
        : Math.max(target.defaultStartLedger, committedLedger);

    if (startLedger > latestLedger) {
      return {
        contractName: target.contractName,
        contractId: target.contractId,
        startLedger,
        endLedger: latestLedger,
        fetchedCount: 0,
        insertedCount: 0,
        duplicatesSkipped: 0,
        verifiedTxCount: 0,
      };
    }

    // 2. Fetch events from Soroban RPC
    const rpcRes = await this.stellarClient.getContractEvents({
      contractId: target.contractId,
      startLedger,
      limit: 100,
    });

    const rawEvents = (rpcRes.events ?? []) as unknown as RawSorobanEventInput[];
    const decodedEvents = rawEvents.map((raw) =>
      decodeSorobanEvent(raw, target.contractId, target.contractName)
    );

    // 3. Independently verify unique transaction hashes via getTransaction
    const txStatusCache = new Map<string, { verified: boolean; status: string }>();
    for (const ev of decodedEvents) {
      if (!txStatusCache.has(ev.txHash)) {
        try {
          const verified = await this.stellarClient.verifyTransaction(ev.txHash);
          txStatusCache.set(ev.txHash, {
            verified: verified.status === 'SUCCESS',
            status: verified.status,
          });
        } catch (err) {
          this.logger.warn('Failed to verify tx for event; marking UNKNOWN', {
            txHash: ev.txHash,
            error: err instanceof Error ? err.message : String(err),
          });
          txStatusCache.set(ev.txHash, { verified: false, status: 'UNKNOWN' });
        }
      }
    }

    // 4. Transactional persistence + crash-safe cursor advancement
    const dbClient = await this.pool.connect();
    let insertedCount = 0;
    let duplicatesSkipped = 0;
    let maxLedgerObserved = startLedger;
    let lastPagingToken: string | null = null;

    try {
      await dbClient.query('BEGIN');

      for (const ev of decodedEvents) {
        const txCheck = txStatusCache.get(ev.txHash) ?? { verified: false, status: 'UNKNOWN' };
        const insertRes = await dbClient.query<{ id: string }>(
          `INSERT INTO contract_events (
             event_uid, network, contract_id, contract_name, event_type,
             tx_hash, ledger_sequence, ledger_closed_at, paging_token,
             topics_json, payload_json, tx_verified, tx_status
           )
           VALUES ($1, 'testnet', $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12)
           ON CONFLICT (event_uid) DO NOTHING
           RETURNING id`,
          [
            ev.eventUid,
            ev.contractId,
            ev.contractName,
            ev.eventType,
            ev.txHash,
            ev.ledgerSequence,
            ev.ledgerClosedAt,
            ev.pagingToken,
            JSON.stringify(ev.topics),
            JSON.stringify(ev.payload),
            txCheck.verified,
            txCheck.status,
          ]
        );

        if (insertRes.rowCount && insertRes.rowCount > 0) {
          insertedCount += 1;
        } else {
          duplicatesSkipped += 1;
        }

        if (ev.ledgerSequence > maxLedgerObserved) {
          maxLedgerObserved = ev.ledgerSequence;
        }
        if (ev.pagingToken) {
          lastPagingToken = ev.pagingToken;
        }
      }

      const nextCursorLedger = Math.max(committedLedger, maxLedgerObserved, latestLedger);

      await dbClient.query(
        `INSERT INTO indexer_cursors (
           network, contract_id, contract_name, last_processed_ledger,
           last_paging_token, events_indexed_total, last_run_status, last_error, updated_at
         )
         VALUES ('testnet', $1, $2, $3, $4, $5, 'OK', NULL, NOW())
         ON CONFLICT (network, contract_id)
         DO UPDATE SET
           last_processed_ledger = GREATEST(indexer_cursors.last_processed_ledger, EXCLUDED.last_processed_ledger),
           last_paging_token = COALESCE(EXCLUDED.last_paging_token, indexer_cursors.last_paging_token),
           events_indexed_total = indexer_cursors.events_indexed_total + $5,
           last_run_status = 'OK',
           last_error = NULL,
           updated_at = NOW()`,
        [
          target.contractId,
          target.contractName,
          nextCursorLedger,
          lastPagingToken,
          insertedCount,
        ]
      );

      await dbClient.query('COMMIT');
    } catch (err) {
      await dbClient.query('ROLLBACK');
      this.logger.error('Indexer transaction rolled back', {
        contractName: target.contractName,
        error: err instanceof Error ? err.message : String(err),
      });
      throw err;
    } finally {
      dbClient.release();
    }

    const verifiedTxCount = [...txStatusCache.values()].filter((v) => v.verified).length;
    this.logger.info('Contract event sync complete', {
      contractName: target.contractName,
      startLedger,
      endLedger: latestLedger,
      fetchedCount: decodedEvents.length,
      insertedCount,
      duplicatesSkipped,
      verifiedTxCount,
    });

    return {
      contractName: target.contractName,
      contractId: target.contractId,
      startLedger,
      endLedger: latestLedger,
      fetchedCount: decodedEvents.length,
      insertedCount,
      duplicatesSkipped,
      verifiedTxCount,
    };
  }
}
