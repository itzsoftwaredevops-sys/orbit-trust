export type StellarClientErrorCode =
  | 'MAINNET_FORBIDDEN'
  | 'INVALID_CONFIG'
  | 'INVALID_CONTRACT_ID'
  | 'RPC_ERROR'
  | 'SIMULATION_FAILED'
  | 'SUBMISSION_FAILED'
  | 'TX_FAILED'
  | 'TX_TIMEOUT'
  | 'WALLET_REJECTED'
  | 'WALLET_NETWORK_MISMATCH'
  | 'WALLET_UNAVAILABLE';

export class StellarClientError extends Error {
  public readonly code: StellarClientErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    code: StellarClientErrorCode,
    message: string,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'StellarClientError';
    this.code = code;
    this.details = details;
  }
}
