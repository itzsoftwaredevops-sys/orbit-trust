import {
  Asset,
  Contract,
  Memo,
  TransactionBuilder,
  rpc,
  scValToNative,
  xdr,
} from '@stellar/stellar-sdk';
import {
  assertTestnetOnly,
  createTestnetConfig,
  validateContractId,
  type StellarClientConfig,
} from './config.js';
import { StellarClientError } from './errors.js';
import { StructuredLogger } from './logger.js';
import type { StellarWalletAdapter } from './wallet.js';

export type TransactionLifecycleStatus = 'SUBMITTED' | 'CONFIRMED' | 'FAILED';

export interface TransactionEvidence<T = unknown> {
  hash: string;
  status: TransactionLifecycleStatus;
  ledger: number;
  createdAt: number;
  returnValue?: T;
  explorerUrl: string;
  contractId: string;
  method: string;
}

export interface ContractInvokeWriteParams {
  contractId: string;
  method: string;
  args?: xdr.ScVal[];
  signer: StellarWalletAdapter;
  memo?: string;
}

export interface ContractInvokeReadParams {
  contractId: string;
  method: string;
  args?: xdr.ScVal[];
  sourcePublicKey: string;
}

export interface VerifiedTransactionResult {
  hash: string;
  status: 'SUCCESS' | 'FAILED' | 'NOT_FOUND';
  ledger?: number;
  createdAt?: number;
  returnValue?: unknown;
  explorerUrl: string;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class OrbitStellarClient {
  public readonly config: StellarClientConfig;
  public readonly server: rpc.Server;
  private readonly logger: StructuredLogger;

  constructor(
    configOverrides: Partial<StellarClientConfig> = {},
    logger: StructuredLogger = new StructuredLogger('stellar-client')
  ) {
    this.config = createTestnetConfig(configOverrides);
    assertTestnetOnly(this.config);
    this.server = new rpc.Server(this.config.rpcUrl, { allowHttp: false });
    this.logger = logger;
  }

  private async withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= this.config.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (err) {
        lastError = err;
        if (err instanceof StellarClientError) {
          throw err;
        }
        this.logger.warn(`RPC call "${label}" failed (attempt ${attempt}/${this.config.maxRetries})`, {
          error: err instanceof Error ? err.message : String(err),
        });
        if (attempt < this.config.maxRetries) {
          await sleep(this.config.retryDelayMs * attempt);
        }
      }
    }
    throw new StellarClientError(
      'RPC_ERROR',
      `RPC call "${label}" failed after ${this.config.maxRetries} attempts`,
      { cause: lastError instanceof Error ? lastError.message : String(lastError) }
    );
  }

  public async getHealth() {
    return this.withRetry('getHealth', () => this.server.getHealth());
  }

  public async getNetwork() {
    return this.withRetry('getNetwork', () => this.server.getNetwork());
  }

  public async getLatestLedger() {
    return this.withRetry('getLatestLedger', () => this.server.getLatestLedger());
  }

  public async getAccount(publicKey: string) {
    return this.withRetry('getAccount', () => this.server.getAccount(publicKey));
  }

  public getNativeAssetContractId(): string {
    return Asset.native().contractId(this.config.networkPassphrase);
  }

  public getExplorerTxUrl(hash: string): string {
    return `${this.config.explorerBaseUrl}/tx/${hash}`;
  }

  /**
   * Read-only contract invocation via Soroban RPC simulation.
   */
  public async invokeContractRead<T = unknown>(params: ContractInvokeReadParams): Promise<T> {
    assertTestnetOnly(this.config);
    validateContractId(params.contractId);

    const account = await this.getAccount(params.sourcePublicKey);
    const contract = new Contract(params.contractId);
    const tx = new TransactionBuilder(account, {
      fee: this.config.defaultFee,
      networkPassphrase: this.config.networkPassphrase,
    })
      .addOperation(contract.call(params.method, ...(params.args ?? [])))
      .setTimeout(this.config.txTimeoutSeconds)
      .build();

    const sim = await this.withRetry(`simulate:${params.method}`, () =>
      this.server.simulateTransaction(tx)
    );
    if (rpc.Api.isSimulationError(sim)) {
      throw new StellarClientError('SIMULATION_FAILED', `Simulation failed: ${sim.error}`, {
        contractId: params.contractId,
        method: params.method,
      });
    }
    if (!sim.result) {
      return undefined as T;
    }
    return scValToNative(sim.result.retval) as T;
  }

  /**
   * Full Soroban transaction lifecycle:
   * BUILD -> SIMULATE -> SIGN -> SUBMIT -> CONFIRM -> VERIFY
   */
  public async invokeContractWrite<T = unknown>(
    params: ContractInvokeWriteParams
  ): Promise<TransactionEvidence<T>> {
    assertTestnetOnly(this.config);
    validateContractId(params.contractId);

    const sourcePublicKey = await params.signer.getPublicKey();
    const account = await this.getAccount(sourcePublicKey);
    const contract = new Contract(params.contractId);

    const builder = new TransactionBuilder(account, {
      fee: this.config.defaultFee,
      networkPassphrase: this.config.networkPassphrase,
    })
      .addOperation(contract.call(params.method, ...(params.args ?? [])))
      .setTimeout(this.config.txTimeoutSeconds);

    if (params.memo) {
      builder.addMemo(Memo.text(params.memo.slice(0, 28)));
    }

    const rawTx = builder.build();

    // 1. SIMULATE
    const sim = await this.withRetry(`simulate:${params.method}`, () =>
      this.server.simulateTransaction(rawTx)
    );
    if (rpc.Api.isSimulationError(sim)) {
      throw new StellarClientError(
        'SIMULATION_FAILED',
        `Contract simulation failed for ${params.method}: ${sim.error}`,
        { contractId: params.contractId, method: params.method }
      );
    }

    // 2. ASSEMBLE (fees, footprint, Soroban resources)
    const assembledTx = rpc.assembleTransaction(rawTx, sim).build();

    // 3. SIGN (via wallet adapter enforcing Testnet passphrase)
    const signedXdr = await params.signer.signTransaction(
      assembledTx.toXDR(),
      this.config.networkPassphrase
    );
    const signedTx = TransactionBuilder.fromXDR(signedXdr, this.config.networkPassphrase);

    // 4. SUBMIT
    const sendRes = await this.withRetry(`send:${params.method}`, () =>
      this.server.sendTransaction(signedTx)
    );
    if (sendRes.status === 'ERROR') {
      throw new StellarClientError(
        'SUBMISSION_FAILED',
        `Transaction submission rejected for ${params.method}`,
        { hash: sendRes.hash, errorResult: sendRes.errorResult?.toXDR('base64') }
      );
    }

    this.logger.info('Transaction submitted to Stellar Testnet', {
      hash: sendRes.hash,
      status: sendRes.status,
      contractId: params.contractId,
      method: params.method,
    });

    // 5. CONFIRM (poll authoritative getTransaction until terminal state)
    const deadline = Date.now() + this.config.pollTimeoutMs;
    while (Date.now() < deadline) {
      const txRes = await this.withRetry(`poll:${sendRes.hash}`, () =>
        this.server.getTransaction(sendRes.hash)
      );

      if (txRes.status === rpc.Api.GetTransactionStatus.SUCCESS) {
        const returnValue = txRes.returnValue
          ? (scValToNative(txRes.returnValue) as T)
          : undefined;
        return {
          hash: sendRes.hash,
          status: 'CONFIRMED',
          ledger: txRes.ledger,
          createdAt: txRes.createdAt,
          returnValue,
          explorerUrl: this.getExplorerTxUrl(sendRes.hash),
          contractId: params.contractId,
          method: params.method,
        };
      }

      if (txRes.status === rpc.Api.GetTransactionStatus.FAILED) {
        throw new StellarClientError(
          'TX_FAILED',
          `Transaction confirmed as FAILED on ledger ${txRes.ledger}`,
          { hash: sendRes.hash, ledger: txRes.ledger }
        );
      }

      await sleep(this.config.pollIntervalMs);
    }

    throw new StellarClientError(
      'TX_TIMEOUT',
      `Transaction ${sendRes.hash} did not reach terminal confirmation within ${this.config.pollTimeoutMs}ms`,
      { hash: sendRes.hash }
    );
  }

  /**
   * Independently retrieves and verifies an on-chain transaction by hash.
   */
  public async verifyTransaction(hash: string): Promise<VerifiedTransactionResult> {
    const res = await this.withRetry(`verify:${hash}`, () => this.server.getTransaction(hash));
    if (res.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
      return {
        hash,
        status: 'NOT_FOUND',
        explorerUrl: this.getExplorerTxUrl(hash),
      };
    }
    if (res.status === rpc.Api.GetTransactionStatus.FAILED) {
      return {
        hash,
        status: 'FAILED',
        ledger: res.ledger,
        createdAt: res.createdAt,
        explorerUrl: this.getExplorerTxUrl(hash),
      };
    }
    return {
      hash,
      status: 'SUCCESS',
      ledger: res.ledger,
      createdAt: res.createdAt,
      returnValue: res.returnValue ? scValToNative(res.returnValue) : undefined,
      explorerUrl: this.getExplorerTxUrl(hash),
    };
  }

  /**
   * Retrieves authoritative Soroban contract events starting at `startLedger`.
   */
  public async getContractEvents(params: {
    contractId: string;
    startLedger: number;
    limit?: number;
  }) {
    validateContractId(params.contractId);
    return this.withRetry(`getEvents:${params.contractId}`, () =>
      this.server.getEvents({
        startLedger: params.startLedger,
        filters: [{ type: 'contract', contractIds: [params.contractId] }],
        limit: params.limit ?? 50,
      })
    );
  }
}
