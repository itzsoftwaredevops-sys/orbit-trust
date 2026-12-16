export type PaymentState =
  | 'DISCOVERED'
  | 'REQUIREMENTS_RECEIVED'
  | 'POLICY_EVALUATED'
  | 'AWAITING_AUTHORIZATION'
  | 'AUTHORIZED'
  | 'SUBMITTED'
  | 'SETTLEMENT_PENDING'
  | 'CONFIRMED'
  | 'RECEIPT_ISSUED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'FAILED'
  | 'SETTLEMENT_UNKNOWN'
  | 'RECONCILIATION_REQUIRED'
  | 'REFUNDED'
  | 'DISPUTED';

export const PAYMENT_TRANSITIONS: Readonly<Record<PaymentState, readonly PaymentState[]>> = {
  DISCOVERED: ['REQUIREMENTS_RECEIVED', 'FAILED'],
  REQUIREMENTS_RECEIVED: ['POLICY_EVALUATED', 'REJECTED', 'EXPIRED'],
  POLICY_EVALUATED: ['AWAITING_AUTHORIZATION', 'REJECTED', 'EXPIRED'],
  AWAITING_AUTHORIZATION: ['AUTHORIZED', 'REJECTED', 'EXPIRED'],
  AUTHORIZED: ['SUBMITTED', 'EXPIRED', 'FAILED'],
  SUBMITTED: ['SETTLEMENT_PENDING', 'CONFIRMED', 'FAILED', 'SETTLEMENT_UNKNOWN'],
  SETTLEMENT_PENDING: ['CONFIRMED', 'FAILED', 'SETTLEMENT_UNKNOWN', 'RECONCILIATION_REQUIRED'],
  SETTLEMENT_UNKNOWN: ['RECONCILIATION_REQUIRED', 'CONFIRMED', 'FAILED'],
  RECONCILIATION_REQUIRED: ['CONFIRMED', 'FAILED'],
  CONFIRMED: ['RECEIPT_ISSUED', 'DISPUTED', 'REFUNDED'],
  RECEIPT_ISSUED: ['DISPUTED', 'REFUNDED'],
  REJECTED: [],
  EXPIRED: [],
  FAILED: [],
  REFUNDED: [],
  DISPUTED: ['CONFIRMED', 'REFUNDED'],
};

export function assertValidPaymentTransition(from: PaymentState, to: PaymentState): void {
  const allowed = PAYMENT_TRANSITIONS[from];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid payment state transition: ${from} -> ${to}`);
  }
}

export interface VerifiablePaymentReceipt {
  schemaVersion: '1.0';
  receiptId: string;
  paymentId: string;
  protocol: 'x402' | 'mpp';
  protocolVersion: number;
  scheme: string;
  network: 'stellar:testnet';
  payerAddress: string;
  payeeAddress: string;
  assetContract: string;
  amount: string;
  decimals: number;
  transactionHash: string;
  ledger: number;
  settlementStatus: 'CONFIRMED';
  resourceId: string;
  challengeId: string;
  createdAt: string;
  confirmedAt: string;
  verificationMethod: 'stellar-rpc';
  explorerUrl: string;
}

export interface PaymentProtocolAdapter {
  readonly protocol: 'x402' | 'mpp';
  getCapabilities(): Record<string, unknown>;
}
