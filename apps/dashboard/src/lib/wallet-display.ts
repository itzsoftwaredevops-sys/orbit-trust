/**
 * Pure wallet-display state model and decimal-safe formatting helpers.
 * Zero React or browser dependencies so unit/regression tests can exercise it directly.
 */

export type WalletConnectionStatus =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'wrong-network';

export type AssetLookupStatus = 'idle' | 'loading' | 'loaded' | 'error';

export type TrustlineLookupStatus =
  | 'idle'
  | 'loading'
  | 'active'
  | 'missing'
  | 'unknown'
  | 'error';

export type TxLifecycleStatus =
  | 'disconnected'
  | 'pending'
  | 'prepared'
  | 'awaiting-signature'
  | 'submitted'
  | 'confirmed'
  | 'failed'
  | 'historical'
  | 'unavailable';

export type DisplayTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface WalletDisplayInput {
  connectionStatus: WalletConnectionStatus;
  balanceStatus: AssetLookupStatus;
  trustlineStatus: TrustlineLookupStatus;
  xlmBalance: string | null | undefined;
  usdcBalance: string | null | undefined;
}

export interface ResolvedWalletDisplay {
  xlmDisplay: string;
  usdcDisplay: string;
  xlmAvailableLabel: string;
  usdcAvailableLabel: string;
  trustlineBadgeLabel: string;
  trustlineBadgeTone: DisplayTone;
  trustlineDetailNote: string | null;
  walletBarBalanceLabel: string;
  canTransact: boolean;
  canRetryLookup: boolean;
  stateSummaryLabel: string;
}

const DECIMAL_RE = /^(?:0|[1-9]\d*)(?:\.\d+)?$/;
const INT_STROOPS_RE = /^\d+$/;

/**
 * Strictly validates a non-negative base-10 decimal string.
 * Rejects NaN, Infinity, negative numbers, scientific notation, empty strings, and malformed values.
 */
export function parseSafeDecimal(raw: string | null | undefined): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !DECIMAL_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Formats a validated decimal string using integer string manipulation (no float rounding drift).
 * Preserves legitimate zero values (e.g. "0" -> "0.00").
 */
export function formatSafeDecimalValue(
  raw: string | null | undefined,
  maxFractionDigits = 4,
  minFractionDigits = 2
): string | null {
  const clean = parseSafeDecimal(raw);
  if (clean === null) return null;

  const [rawInt = '0', rawFrac = ''] = clean.split('.');
  const trimmedFrac = rawFrac.slice(0, maxFractionDigits).replace(/0+$/, '');
  const paddedFrac =
    trimmedFrac.length < minFractionDigits
      ? trimmedFrac.padEnd(minFractionDigits, '0')
      : trimmedFrac;

  const intWithCommas = rawInt.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return paddedFrac.length > 0 ? `${intWithCommas}.${paddedFrac}` : intWithCommas;
}

export function formatDecimalAsset(
  raw: string | null | undefined,
  symbol: string,
  maxFractionDigits = 4,
  minFractionDigits = 2
): string | null {
  const formatted = formatSafeDecimalValue(raw, maxFractionDigits, minFractionDigits);
  return formatted === null ? null : `${formatted} ${symbol}`;
}

/**
 * BigInt-safe Stellar stroops (10^7 per XLM) formatter.
 * Returns null if input is missing or not a valid non-negative integer string.
 */
export function formatStroopsToXlm(
  stroops: string | number | bigint | null | undefined,
  minFractionDigits = 2,
  maxFractionDigits = 7
): string | null {
  if (stroops === null || stroops === undefined) return null;
  let value: bigint;
  try {
    if (typeof stroops === 'bigint') {
      if (stroops < 0n) return null;
      value = stroops;
    } else if (typeof stroops === 'number') {
      if (!Number.isFinite(stroops) || !Number.isInteger(stroops) || stroops < 0) return null;
      value = BigInt(stroops);
    } else {
      const trimmed = stroops.trim();
      if (!INT_STROOPS_RE.test(trimmed)) return null;
      value = BigInt(trimmed);
    }
  } catch {
    return null;
  }

  const whole = value / 10_000_000n;
  const fracRaw = (value % 10_000_000n).toString().padStart(7, '0');
  const trimmedFrac = fracRaw.slice(0, maxFractionDigits).replace(/0+$/, '');
  const paddedFrac =
    trimmedFrac.length < minFractionDigits
      ? trimmedFrac.padEnd(minFractionDigits, '0')
      : trimmedFrac;

  const wholeFmt = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return paddedFrac.length > 0 ? `${wholeFmt}.${paddedFrac} XLM` : `${wholeFmt} XLM`;
}

/**
 * Formats an integer count safely without coercing undefined/null/invalid to 0.
 */
export function formatOptionalInteger(raw: number | string | null | undefined): string {
  if (raw === null || raw === undefined) return '—';
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && Number.isInteger(raw) && raw >= 0 ? String(raw) : '—';
  }
  const trimmed = raw.trim();
  return INT_STROOPS_RE.test(trimmed) ? trimmed : '—';
}

/**
 * Resolves explicit, unambiguous user-facing wallet and trustline display strings.
 * Never displays fabricated zeros, never claims a trustline exists while disconnected/loading/failed.
 */
export function resolveWalletDisplayState(input: WalletDisplayInput): ResolvedWalletDisplay {
  const { connectionStatus, balanceStatus, trustlineStatus, xlmBalance, usdcBalance } = input;

  if (connectionStatus === 'disconnected') {
    return {
      xlmDisplay: 'Not connected',
      usdcDisplay: '—',
      xlmAvailableLabel: 'Connect wallet to check',
      usdcAvailableLabel: 'Connect wallet to check',
      trustlineBadgeLabel: 'Connect wallet to check',
      trustlineBadgeTone: 'neutral',
      trustlineDetailNote: null,
      walletBarBalanceLabel: 'Connect Wallet',
      canTransact: false,
      canRetryLookup: false,
      stateSummaryLabel: 'Disconnected',
    };
  }

  if (connectionStatus === 'connecting') {
    return {
      xlmDisplay: 'Connecting…',
      usdcDisplay: 'Connecting…',
      xlmAvailableLabel: 'Connecting…',
      usdcAvailableLabel: 'Connecting…',
      trustlineBadgeLabel: 'Connecting…',
      trustlineBadgeTone: 'neutral',
      trustlineDetailNote: null,
      walletBarBalanceLabel: 'Connecting…',
      canTransact: false,
      canRetryLookup: false,
      stateSummaryLabel: 'Connecting',
    };
  }

  if (connectionStatus === 'wrong-network') {
    return {
      xlmDisplay: 'Wrong network',
      usdcDisplay: '—',
      xlmAvailableLabel: 'Switch to Stellar Testnet',
      usdcAvailableLabel: 'Switch to Stellar Testnet',
      trustlineBadgeLabel: 'Switch to Stellar Testnet',
      trustlineBadgeTone: 'warning',
      trustlineDetailNote: 'Switch your wallet to Stellar Testnet to check balances and trustlines.',
      walletBarBalanceLabel: 'Wrong network',
      canTransact: false,
      canRetryLookup: false,
      stateSummaryLabel: 'Switch to Stellar Testnet',
    };
  }

  // Connected on Stellar Testnet
  const formattedXlm = formatDecimalAsset(xlmBalance, 'XLM', 4, 2);
  const formattedUsdc = formatDecimalAsset(usdcBalance, 'USDC', 4, 2);

  let xlmDisplay: string;
  let xlmAvailableLabel: string;
  let walletBarBalanceLabel: string;

  if (balanceStatus === 'loading' || balanceStatus === 'idle') {
    xlmDisplay = 'Checking balance…';
    xlmAvailableLabel = 'Checking balance…';
    walletBarBalanceLabel = 'Checking balance…';
  } else if (balanceStatus === 'error' || formattedXlm === null) {
    xlmDisplay = 'Balance unavailable';
    xlmAvailableLabel = 'Balance unavailable';
    walletBarBalanceLabel = 'Balance unavailable';
  } else {
    xlmDisplay = formattedXlm;
    xlmAvailableLabel = `${formattedXlm} avail`;
    walletBarBalanceLabel = formatDecimalAsset(xlmBalance, 'XLM', 2, 2) ?? 'Balance unavailable';
  }

  let trustlineBadgeLabel: string;
  let trustlineBadgeTone: DisplayTone;
  let usdcDisplay: string;
  let usdcAvailableLabel: string;
  let trustlineDetailNote: string | null = null;

  switch (trustlineStatus) {
    case 'idle':
    case 'loading':
      trustlineBadgeLabel = 'Checking trustline…';
      trustlineBadgeTone = 'neutral';
      usdcDisplay = 'Checking balance…';
      usdcAvailableLabel = 'Checking balance…';
      break;
    case 'active':
      trustlineBadgeLabel = 'Trustline active';
      trustlineBadgeTone = 'success';
      if (balanceStatus === 'error' || formattedUsdc === null) {
        usdcDisplay = 'Balance unavailable';
        usdcAvailableLabel = 'Balance unavailable';
      } else {
        usdcDisplay = formattedUsdc;
        usdcAvailableLabel = `${formattedUsdc} avail`;
      }
      break;
    case 'missing':
      trustlineBadgeLabel = 'Trustline required';
      trustlineBadgeTone = 'warning';
      usdcDisplay = 'No trustline';
      usdcAvailableLabel = 'Trustline required';
      trustlineDetailNote = 'A USDC trustline will be included in this transaction if required.';
      break;
    case 'unknown':
    case 'error':
      trustlineBadgeLabel = 'Unable to verify';
      trustlineBadgeTone = 'warning';
      usdcDisplay = 'Balance unavailable';
      usdcAvailableLabel = 'Unable to verify';
      trustlineDetailNote = 'Could not confirm USDC trustline status. Retry to check again.';
      break;
  }

  const canRetryLookup =
    balanceStatus === 'error' || trustlineStatus === 'error' || trustlineStatus === 'unknown';

  return {
    xlmDisplay,
    usdcDisplay,
    xlmAvailableLabel,
    usdcAvailableLabel,
    trustlineBadgeLabel,
    trustlineBadgeTone,
    trustlineDetailNote,
    walletBarBalanceLabel,
    canTransact: balanceStatus === 'loaded' && formattedXlm !== null,
    canRetryLookup,
    stateSummaryLabel: trustlineBadgeLabel,
  };
}

/**
 * Returns a prospective trustline disclosure strictly when swapping XLM -> USDC
 * on a connected Testnet wallet whose trustline is confirmed missing (or unverified).
 * Never claims a trustline has already been created.
 */
export function getTrustlineDisclosure(
  direction: 'XLM_TO_USDC' | 'USDC_TO_XLM',
  connectionStatus: WalletConnectionStatus,
  trustlineStatus: TrustlineLookupStatus
): string | null {
  if (direction !== 'XLM_TO_USDC' || connectionStatus !== 'connected') return null;
  if (trustlineStatus === 'missing') {
    return 'A USDC trustline will be included in this transaction if required.';
  }
  if (trustlineStatus === 'unknown' || trustlineStatus === 'error') {
    return 'USDC trustline status could not be verified. Check again before swapping.';
  }
  return null;
}

/**
 * Monotonic async guard preventing stale responses from earlier wallets,
 * slow refreshes, disconnects, or unmounts from overwriting newer state.
 */
export function createAsyncStateGuard() {
  let seq = 0;
  let activeKey: string | null = null;
  let disposed = false;

  return {
    begin(key: string | null): number {
      seq += 1;
      activeKey = key;
      return seq;
    },
    invalidate(): void {
      seq += 1;
      activeKey = null;
    },
    dispose(): void {
      disposed = true;
      seq += 1;
      activeKey = null;
    },
    isCurrent(token: number, key: string | null): boolean {
      return !disposed && token === seq && activeKey === key;
    },
  };
}

export function getTxLifecycleLabel(status: TxLifecycleStatus): string {
  switch (status) {
    case 'disconnected':
      return 'Connect wallet';
    case 'pending':
      return 'Pending';
    case 'prepared':
      return 'Prepared';
    case 'awaiting-signature':
      return 'Awaiting signature';
    case 'submitted':
      return 'Submitted';
    case 'confirmed':
      return 'Confirmed';
    case 'failed':
      return 'Failed';
    case 'historical':
      return 'Historical (2026-12-16)';
    case 'unavailable':
      return 'Unavailable';
  }
}

export type SwapDirection = 'XLM_TO_USDC' | 'USDC_TO_XLM';

export type SwapReadinessBlockReason =
  | 'disconnected'
  | 'connecting'
  | 'wrong-network'
  | 'invalid-amount'
  | 'policy-exceeded'
  | 'balance-loading'
  | 'balance-unavailable'
  | 'trustline-loading'
  | 'trustline-unverified'
  | 'trustline-missing'
  | 'usdc-balance-unavailable'
  | 'insufficient-xlm'
  | 'insufficient-usdc'
  | 'quote-unavailable';

export interface SwapReadinessInput {
  direction: SwapDirection;
  connectionStatus: WalletConnectionStatus;
  balanceStatus: AssetLookupStatus;
  trustlineStatus: TrustlineLookupStatus;
  xlmBalance: string | null | undefined;
  usdcBalance: string | null | undefined;
  sendAmount: string | null | undefined;
  hasValidQuote: boolean;
  minReceived: string | null | undefined;
  blockedByPolicy: boolean;
  policyCapXlm?: string | null;
}

export interface SwapReadinessResult {
  canPrepare: boolean;
  addTrustline: boolean;
  requiresTrustlineDisclosure: boolean;
  blockReason: SwapReadinessBlockReason | null;
  userMessage: string | null;
  canRetryLookup: boolean;
  tone: DisplayTone;
}

/**
 * Exact BigInt scaled-decimal comparison (no floating-point drift).
 * Returns -1 if a < b, 0 if a === b, 1 if a > b, or null if either input is invalid.
 */
export function compareSafeDecimals(
  a: string | null | undefined,
  b: string | null | undefined
): -1 | 0 | 1 | null {
  const cleanA = parseSafeDecimal(a);
  const cleanB = parseSafeDecimal(b);
  if (cleanA === null || cleanB === null) return null;

  const [intA = '0', fracA = ''] = cleanA.split('.');
  const [intB = '0', fracB = ''] = cleanB.split('.');
  const scale = Math.max(fracA.length, fracB.length);
  const scaledA = BigInt(intA + fracA.padEnd(scale, '0'));
  const scaledB = BigInt(intB + fracB.padEnd(scale, '0'));

  if (scaledA < scaledB) return -1;
  if (scaledA > scaledB) return 1;
  return 0;
}

function blockedSwap(
  blockReason: SwapReadinessBlockReason,
  userMessage: string,
  tone: DisplayTone = 'warning',
  canRetryLookup = false
): SwapReadinessResult {
  return {
    canPrepare: false,
    addTrustline: false,
    requiresTrustlineDisclosure: false,
    blockReason,
    userMessage,
    canRetryLookup,
    tone,
  };
}

/**
 * Evaluates direction-aware SDEX swap preparation readiness.
 * - Never interprets unknown/error/loading trustline status as confirmed missing.
 * - Sets addTrustline=true ONLY for XLM_TO_USDC when trustline absence is explicitly confirmed ('missing').
 * - Keeps unrelated non-USDC operations governed independently via resolveWalletDisplayState().
 */
export function evaluateSwapReadiness(input: SwapReadinessInput): SwapReadinessResult {
  const {
    direction,
    connectionStatus,
    balanceStatus,
    trustlineStatus,
    xlmBalance,
    usdcBalance,
    sendAmount,
    hasValidQuote,
    minReceived,
    blockedByPolicy,
    policyCapXlm,
  } = input;

  if (connectionStatus === 'disconnected') {
    return blockedSwap(
      'disconnected',
      'Connect a Stellar Testnet wallet before preparing a swap.',
      'neutral'
    );
  }

  if (connectionStatus === 'connecting') {
    return blockedSwap(
      'connecting',
      'Wallet connection in progress. Wait for Testnet verification to complete.',
      'neutral'
    );
  }

  if (connectionStatus === 'wrong-network') {
    return blockedSwap(
      'wrong-network',
      'Switch your wallet to Stellar Testnet before preparing a swap.',
      'warning'
    );
  }

  const cleanAmount = parseSafeDecimal(sendAmount);
  if (cleanAmount === null || compareSafeDecimals(cleanAmount, '0') !== 1) {
    return blockedSwap(
      'invalid-amount',
      'Enter a valid positive swap amount before continuing.',
      'warning'
    );
  }

  if (blockedByPolicy) {
    const capSuffix = policyCapXlm ? ` of ${policyCapXlm} XLM` : '';
    return blockedSwap(
      'policy-exceeded',
      `Swap exceeds your agent policy cap${capSuffix}. Lower the amount or raise the cap to proceed.`,
      'danger'
    );
  }

  if (balanceStatus === 'idle' || balanceStatus === 'loading') {
    return blockedSwap(
      'balance-loading',
      'Checking wallet balances on Stellar Testnet…',
      'neutral'
    );
  }

  const cleanXlm = parseSafeDecimal(xlmBalance);
  if (balanceStatus === 'error' || cleanXlm === null) {
    return blockedSwap(
      'balance-unavailable',
      'Wallet balance could not be verified. Retry verification before swapping.',
      'warning',
      true
    );
  }

  if (trustlineStatus === 'idle' || trustlineStatus === 'loading') {
    return blockedSwap(
      'trustline-loading',
      'Checking USDC trustline status on Stellar Testnet…',
      'neutral'
    );
  }

  if (trustlineStatus === 'unknown' || trustlineStatus === 'error') {
    return blockedSwap(
      'trustline-unverified',
      'USDC trustline status could not be verified. Retry verification before preparing this swap.',
      'warning',
      true
    );
  }

  const cleanMin = parseSafeDecimal(minReceived);
  const quoteReady = hasValidQuote && cleanMin !== null && compareSafeDecimals(cleanMin, '0') === 1;

  if (direction === 'XLM_TO_USDC') {
    const xlmCmp = compareSafeDecimals(cleanXlm, cleanAmount);
    if (xlmCmp === -1) {
      const formattedXlm = formatDecimalAsset(cleanXlm, 'XLM', 4, 2) ?? 'Balance unavailable';
      return blockedSwap(
        'insufficient-xlm',
        `Insufficient XLM balance (${formattedXlm} available). Lower the swap amount or fund this Testnet wallet.`,
        'warning'
      );
    }

    if (!quoteReady) {
      return blockedSwap(
        'quote-unavailable',
        'Wait for a valid live Stellar SDEX quote before preparing this swap.',
        'neutral'
      );
    }

    const addTrustline = trustlineStatus === 'missing';
    return {
      canPrepare: true,
      addTrustline,
      requiresTrustlineDisclosure: addTrustline,
      blockReason: null,
      userMessage: null,
      canRetryLookup: false,
      tone: 'success',
    };
  }

  // direction === 'USDC_TO_XLM'
  if (trustlineStatus !== 'active') {
    return blockedSwap(
      'trustline-missing',
      'An active Testnet USDC trustline is required before swapping USDC to XLM.',
      'warning'
    );
  }

  const cleanUsdc = parseSafeDecimal(usdcBalance);
  if (cleanUsdc === null) {
    return blockedSwap(
      'usdc-balance-unavailable',
      'Testnet USDC balance could not be verified. Retry verification before swapping.',
      'warning',
      true
    );
  }

  const usdcCmp = compareSafeDecimals(cleanUsdc, cleanAmount);
  if (usdcCmp === -1) {
    const formattedUsdc = formatDecimalAsset(cleanUsdc, 'USDC', 4, 2) ?? 'Balance unavailable';
    return blockedSwap(
      'insufficient-usdc',
      `Insufficient USDC balance (${formattedUsdc} available). Lower the swap amount before continuing.`,
      'warning'
    );
  }

  if (!quoteReady) {
    return blockedSwap(
      'quote-unavailable',
      'Wait for a valid live Stellar SDEX quote before preparing this swap.',
      'neutral'
    );
  }

  return {
    canPrepare: true,
    addTrustline: false,
    requiresTrustlineDisclosure: false,
    blockReason: null,
    userMessage: null,
    canRetryLookup: false,
    tone: 'success',
  };
}

export interface SwapPreparationPayload<TPath = unknown> {
  direction: SwapDirection;
  sendAmount: string;
  destMin: string;
  addTrustline: boolean;
  path: TPath[];
}

/**
 * Shared execution guard enforcing identical readiness rules between UI controls
 * and direct handler invocations. Guarantees zero preparation calls when ineligible.
 */
export async function runGuardedSwapPreparation<TResult, TPath = unknown>(params: {
  readiness: SwapReadinessResult;
  direction: SwapDirection;
  sendAmount: string;
  destMin: string | null | undefined;
  path: TPath[];
  onBlocked: (readiness: SwapReadinessResult) => void;
  prepareAndExecute: (payload: SwapPreparationPayload<TPath>) => Promise<TResult>;
}): Promise<TResult | null> {
  const { readiness, direction, sendAmount, destMin, path, onBlocked, prepareAndExecute } = params;
  if (!readiness.canPrepare) {
    onBlocked(readiness);
    return null;
  }

  const cleanAmount = parseSafeDecimal(sendAmount);
  const cleanMin = parseSafeDecimal(destMin);
  if (
    cleanAmount === null ||
    compareSafeDecimals(cleanAmount, '0') !== 1 ||
    cleanMin === null ||
    compareSafeDecimals(cleanMin, '0') !== 1
  ) {
    onBlocked(
      blockedSwap(
        'quote-unavailable',
        'Wait for a valid live Stellar SDEX quote before preparing this swap.',
        'neutral'
      )
    );
    return null;
  }

  return prepareAndExecute({
    direction,
    sendAmount: Number(cleanAmount).toFixed(7),
    destMin: cleanMin,
    addTrustline: direction === 'XLM_TO_USDC' && readiness.addTrustline,
    path,
  });
}
