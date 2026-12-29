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

export const STELLAR_DECIMALS = 7;
export const STROOPS_PER_UNIT = 10_000_000n;
export const TESTNET_USDC_CODE = 'USDC';
export const TESTNET_USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
export const DEFAULT_QUOTE_MAX_AGE_MS = 30_000;
export const SUPPORTED_SLIPPAGE_PCTS = ['0.5', '1.0', '2.0'] as const;
const MAX_CLOCK_SKEW_MS = 5_000;
const STELLAR_PUBLIC_KEY_RE = /^G[A-Z2-7]{55}$/;
const STELLAR_ASSET_CODE_4_RE = /^[A-Za-z0-9]{1,4}$/;
const STELLAR_ASSET_CODE_12_RE = /^[A-Za-z0-9]{5,12}$/;

export interface SdexPathAsset {
  asset_type: 'native' | 'credit_alphanum4' | 'credit_alphanum12' | string;
  asset_code?: string;
  asset_issuer?: string;
}

export interface SwapAssetDescriptor {
  type: 'native' | 'credit_alphanum4';
  code: 'XLM' | 'USDC';
  issuer: string | null;
}

export interface SwapQuoteRecord {
  direction: SwapDirection;
  sourceAmount: string;
  destinationAmount: string;
  rate: string;
  path: SdexPathAsset[];
  usdcIssuer: string;
  sourceAsset: SwapAssetDescriptor;
  destinationAsset: SwapAssetDescriptor;
  requestId: number;
  quotedAtMs: number;
  expiresAtMs: number;
}

export interface ValidatedSwapQuoteSnapshot {
  direction: SwapDirection;
  sourceAmount: string;
  destinationAmount: string;
  minReceived: string;
  slippagePct: string;
  rate: string;
  path: SdexPathAsset[];
  usdcIssuer: string;
  sourceAsset: SwapAssetDescriptor;
  destinationAsset: SwapAssetDescriptor;
  requestId: number;
  quotedAtMs: number;
  expiresAtMs: number;
}

export type QuoteInvalidReason =
  | 'invalid-amount'
  | 'invalid-slippage'
  | 'quote-updating'
  | 'quote-failed'
  | 'quote-missing'
  | 'quote-superseded'
  | 'quote-malformed'
  | 'quote-direction-mismatch'
  | 'quote-asset-mismatch'
  | 'quote-amount-mismatch'
  | 'quote-invalid-destination'
  | 'quote-expired';

export interface QuoteValidationResult {
  valid: boolean;
  reason: QuoteInvalidReason | null;
  message: string | null;
  snapshot: ValidatedSwapQuoteSnapshot | null;
}

export type SwapReadinessBlockReason =
  | 'disconnected'
  | 'connecting'
  | 'wrong-network'
  | 'submission-in-progress'
  | 'invalid-amount'
  | 'invalid-slippage'
  | 'policy-exceeded'
  | 'balance-loading'
  | 'balance-unavailable'
  | 'trustline-loading'
  | 'trustline-unverified'
  | 'trustline-missing'
  | 'usdc-balance-unavailable'
  | 'insufficient-xlm'
  | 'insufficient-usdc'
  | 'quote-unavailable'
  | 'quote-updating'
  | 'quote-failed'
  | 'quote-expired'
  | 'quote-mismatch'
  | 'quote-malformed';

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
  isSubmitting?: boolean;
  slippagePct?: string | null;
  quote?: SwapQuoteRecord | null;
  quoteValidation?: QuoteValidationResult | null;
  activeQuoteRequestId?: number;
  isQuoteLoading?: boolean;
  quoteError?: string | null;
  expectedUsdcIssuer?: string;
  nowMs?: number;
}

export interface SwapReadinessResult {
  canPrepare: boolean;
  addTrustline: boolean;
  requiresTrustlineDisclosure: boolean;
  blockReason: SwapReadinessBlockReason | null;
  userMessage: string | null;
  canRetryLookup: boolean;
  canRefreshQuote: boolean;
  validatedSnapshot: ValidatedSwapQuoteSnapshot | null;
  tone: DisplayTone;
}

/**
 * Validates and normalizes a non-negative Stellar decimal string to exact 7 fractional digits.
 * Rejects invalid formats, negative values, scientific notation, and >7 significant fractional digits.
 */
export function canonicalizeStellarDecimal(raw: string | null | undefined): string | null {
  const clean = parseSafeDecimal(raw);
  if (clean === null) return null;
  const [rawInt = '0', rawFrac = ''] = clean.split('.');
  const trimmedFrac = rawFrac.replace(/0+$/, '');
  if (trimmedFrac.length > STELLAR_DECIMALS) return null;
  const normInt = rawInt.replace(/^0+(?=\d)/, '') || '0';
  return `${normInt}.${trimmedFrac.padEnd(STELLAR_DECIMALS, '0')}`;
}

/**
 * Exact BigInt conversion from a Stellar decimal string to integer stroops (10^7 per unit).
 */
export function decimalToStroops(raw: string | null | undefined): bigint | null {
  const canonical = canonicalizeStellarDecimal(raw);
  if (canonical === null) return null;
  const [intPart = '0', fracPart = '0000000'] = canonical.split('.');
  return BigInt(intPart) * STROOPS_PER_UNIT + BigInt(fracPart);
}

/**
 * Exact BigInt conversion from non-negative stroops to a 7-decimal Stellar string.
 */
export function stroopsToDecimal(stroops: bigint): string {
  if (stroops < 0n) {
    throw new RangeError('stroops must be non-negative');
  }
  const whole = stroops / STROOPS_PER_UNIT;
  const frac = (stroops % STROOPS_PER_UNIT).toString().padStart(STELLAR_DECIMALS, '0');
  return `${whole.toString()}.${frac}`;
}

/**
 * Parses a slippage percentage string strictly into integer basis points (0.01% = 1 bps).
 * Enforces supported range (0, 50] with at most 2 decimal places; rejects NaN, Infinity,
 * negative values, zero, scientific notation, and values above 50%.
 */
export function parseSlippageBps(raw: string | null | undefined): bigint | null {
  const clean = parseSafeDecimal(raw);
  if (clean === null) return null;
  const [rawInt = '0', rawFrac = ''] = clean.split('.');
  const trimmedFrac = rawFrac.replace(/0+$/, '');
  if (trimmedFrac.length > 2) return null;
  const bps = BigInt(rawInt) * 100n + BigInt(trimmedFrac.padEnd(2, '0'));
  if (bps <= 0n || bps > 5_000n) return null;
  return bps;
}

/**
 * Exact BigInt floor-rounded minimum received calculation preserving Stellar's 7-decimal precision.
 * Formula: floor(destStroops * (10_000 - slippageBps) / 10_000).
 * Floor rounding guarantees the minimum is never overstated by IEEE-754 floating-point drift.
 */
export function calculateMinReceived(
  destinationAmount: string | null | undefined,
  slippagePct: string | null | undefined
): string | null {
  const destStroops = decimalToStroops(destinationAmount);
  const slipBps = parseSlippageBps(slippagePct);
  if (destStroops === null || destStroops <= 0n || slipBps === null) return null;
  const minStroops = (destStroops * (10_000n - slipBps)) / 10_000n;
  if (minStroops <= 0n) return null;
  return stroopsToDecimal(minStroops);
}

/**
 * Returns the canonical source and destination asset descriptors for an SDEX swap direction.
 */
export function getExpectedSwapAssets(
  direction: SwapDirection,
  usdcIssuer = TESTNET_USDC_ISSUER
): { sourceAsset: SwapAssetDescriptor; destinationAsset: SwapAssetDescriptor } {
  const native: SwapAssetDescriptor = { type: 'native', code: 'XLM', issuer: null };
  const usdc: SwapAssetDescriptor = { type: 'credit_alphanum4', code: TESTNET_USDC_CODE, issuer: usdcIssuer };
  return direction === 'XLM_TO_USDC'
    ? { sourceAsset: native, destinationAsset: usdc }
    : { sourceAsset: usdc, destinationAsset: native };
}

/**
 * Validates that every hop in a Stellar SDEX strict-send path is well-formed (max 5 hops).
 */
export function isValidSdexPath(path: unknown): path is SdexPathAsset[] {
  if (!Array.isArray(path) || path.length > 5) return false;
  for (const hop of path) {
    if (!hop || typeof hop !== 'object') return false;
    const h = hop as Record<string, unknown>;
    if (h.asset_type === 'native') continue;
    if (h.asset_type === 'credit_alphanum4') {
      if (typeof h.asset_code !== 'string' || !STELLAR_ASSET_CODE_4_RE.test(h.asset_code)) return false;
      if (typeof h.asset_issuer !== 'string' || !STELLAR_PUBLIC_KEY_RE.test(h.asset_issuer)) return false;
      continue;
    }
    if (h.asset_type === 'credit_alphanum12') {
      if (typeof h.asset_code !== 'string' || !STELLAR_ASSET_CODE_12_RE.test(h.asset_code)) return false;
      if (typeof h.asset_issuer !== 'string' || !STELLAR_PUBLIC_KEY_RE.test(h.asset_issuer)) return false;
      continue;
    }
    return false;
  }
  return true;
}

function cloneSdexPath(path: SdexPathAsset[]): SdexPathAsset[] {
  return path.map((hop) =>
    hop.asset_type === 'native'
      ? { asset_type: 'native' }
      : {
          asset_type: hop.asset_type,
          asset_code: hop.asset_code,
          asset_issuer: hop.asset_issuer,
        }
  );
}

function assetsEqual(a: unknown, b: SwapAssetDescriptor): boolean {
  if (!a || typeof a !== 'object') return false;
  const obj = a as Record<string, unknown>;
  return obj.type === b.type && obj.code === b.code && (obj.issuer ?? null) === b.issuer;
}

function invalidQuote(reason: QuoteInvalidReason, message: string): QuoteValidationResult {
  return { valid: false, reason, message, snapshot: null };
}

/**
 * Synchronously validates that a quote belongs to the exact current transaction inputs,
 * is complete, well-formed, unexpired, and matches the active request generation.
 */
export function validateSwapQuote(params: {
  quote: SwapQuoteRecord | null | undefined;
  expectedDirection: SwapDirection;
  expectedSourceAmount: string | null | undefined;
  expectedUsdcIssuer?: string;
  activeRequestId?: number;
  isQuoteLoading?: boolean;
  quoteError?: string | null;
  slippagePct: string | null | undefined;
  nowMs?: number;
}): QuoteValidationResult {
  const {
    quote,
    expectedDirection,
    expectedSourceAmount,
    expectedUsdcIssuer = TESTNET_USDC_ISSUER,
    activeRequestId,
    isQuoteLoading = false,
    quoteError = null,
    slippagePct,
    nowMs = Date.now(),
  } = params;

  const canonicalExpectedAmount = canonicalizeStellarDecimal(expectedSourceAmount);
  const expectedStroops = decimalToStroops(canonicalExpectedAmount);
  if (canonicalExpectedAmount === null || expectedStroops === null || expectedStroops <= 0n) {
    return invalidQuote('invalid-amount', 'Enter a valid positive swap amount before requesting a quote.');
  }

  if (parseSlippageBps(slippagePct) === null) {
    return invalidQuote(
      'invalid-slippage',
      'Slippage tolerance must be greater than 0% and at most 50% (up to 2 decimal places).'
    );
  }

  if (isQuoteLoading) {
    return invalidQuote('quote-updating', 'Updating live Stellar SDEX quote for your current inputs…');
  }

  if (quoteError) {
    return invalidQuote('quote-failed', quoteError);
  }

  if (!quote) {
    return invalidQuote('quote-missing', 'Wait for a valid live Stellar SDEX quote before preparing this swap.');
  }

  if (typeof activeRequestId === 'number' && quote.requestId !== activeRequestId) {
    return invalidQuote('quote-superseded', 'Previous quote was superseded by newer inputs. Updating quote…');
  }

  if (
    typeof quote !== 'object' ||
    typeof quote.requestId !== 'number' ||
    !Number.isInteger(quote.requestId) ||
    quote.requestId < 0 ||
    typeof quote.quotedAtMs !== 'number' ||
    !Number.isFinite(quote.quotedAtMs) ||
    typeof quote.expiresAtMs !== 'number' ||
    !Number.isFinite(quote.expiresAtMs) ||
    quote.expiresAtMs <= quote.quotedAtMs ||
    typeof quote.rate !== 'string' ||
    parseSafeDecimal(quote.rate) === null ||
    !isValidSdexPath(quote.path)
  ) {
    return invalidQuote('quote-malformed', 'Received malformed SDEX quote data. Refresh to fetch a new quote.');
  }

  if (quote.direction !== expectedDirection) {
    return invalidQuote('quote-direction-mismatch', 'Quote direction does not match the selected pair. Updating quote…');
  }

  const expectedAssets = getExpectedSwapAssets(expectedDirection, expectedUsdcIssuer);
  if (
    quote.usdcIssuer !== expectedUsdcIssuer ||
    !assetsEqual(quote.sourceAsset, expectedAssets.sourceAsset) ||
    !assetsEqual(quote.destinationAsset, expectedAssets.destinationAsset)
  ) {
    return invalidQuote('quote-asset-mismatch', 'Quote asset pair or issuer does not match Stellar Testnet USDC/XLM.');
  }

  const canonicalQuoteSource = canonicalizeStellarDecimal(quote.sourceAmount);
  const quoteSourceStroops = decimalToStroops(canonicalQuoteSource);
  if (canonicalQuoteSource === null || quoteSourceStroops === null || quoteSourceStroops !== expectedStroops) {
    return invalidQuote('quote-amount-mismatch', 'Quote amount does not match your current input. Updating quote…');
  }

  const canonicalDest = canonicalizeStellarDecimal(quote.destinationAmount);
  const destStroops = decimalToStroops(canonicalDest);
  if (canonicalDest === null || destStroops === null || destStroops <= 0n) {
    return invalidQuote('quote-invalid-destination', 'Quote destination amount is invalid. Refresh to fetch a new quote.');
  }

  if (nowMs >= quote.expiresAtMs || nowMs < quote.quotedAtMs - MAX_CLOCK_SKEW_MS) {
    return invalidQuote('quote-expired', 'This quote has expired. Refresh to get a current Stellar SDEX quote.');
  }

  const minReceived = calculateMinReceived(canonicalDest, slippagePct);
  if (minReceived === null) {
    return invalidQuote('quote-invalid-destination', 'Minimum received amount is invalid after slippage rounding.');
  }

  const cleanSlippage = parseSafeDecimal(slippagePct)!;
  const snapshot: ValidatedSwapQuoteSnapshot = Object.freeze({
    direction: quote.direction,
    sourceAmount: canonicalQuoteSource,
    destinationAmount: canonicalDest,
    minReceived,
    slippagePct: cleanSlippage,
    rate: quote.rate,
    path: cloneSdexPath(quote.path),
    usdcIssuer: quote.usdcIssuer,
    sourceAsset: { ...expectedAssets.sourceAsset },
    destinationAsset: { ...expectedAssets.destinationAsset },
    requestId: quote.requestId,
    quotedAtMs: quote.quotedAtMs,
    expiresAtMs: quote.expiresAtMs,
  });

  return { valid: true, reason: null, message: null, snapshot };
}

/**
 * Evaluates the client-side per-swap XLM policy cap using exact decimal comparison.
 * For USDC_TO_XLM, uses ONLY the currently validated quote's destinationAmount (never stale quotes).
 */
export function evaluateSwapPolicyCap(params: {
  direction: SwapDirection;
  sendAmount: string | null | undefined;
  maxCapXlm: string | null | undefined;
  quoteValidation: QuoteValidationResult | null | undefined;
}): { impliedXlmValue: string | null; blockedByPolicy: boolean } {
  const { direction, sendAmount, maxCapXlm, quoteValidation } = params;
  const cleanCap = parseSafeDecimal(maxCapXlm);
  const capActive = cleanCap !== null && compareSafeDecimals(cleanCap, '0') === 1;

  const impliedXlmValue =
    direction === 'XLM_TO_USDC'
      ? canonicalizeStellarDecimal(sendAmount)
      : quoteValidation?.valid && quoteValidation.snapshot
        ? quoteValidation.snapshot.destinationAmount
        : null;

  if (!capActive || impliedXlmValue === null) {
    return { impliedXlmValue, blockedByPolicy: false };
  }

  return {
    impliedXlmValue,
    blockedByPolicy: compareSafeDecimals(impliedXlmValue, cleanCap) === 1,
  };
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
  canRetryLookup = false,
  canRefreshQuote = false
): SwapReadinessResult {
  return {
    canPrepare: false,
    addTrustline: false,
    requiresTrustlineDisclosure: false,
    blockReason,
    userMessage,
    canRetryLookup,
    canRefreshQuote,
    validatedSnapshot: null,
    tone,
  };
}

function mapQuoteReasonToBlockReason(reason: QuoteInvalidReason | null): SwapReadinessBlockReason {
  switch (reason) {
    case 'invalid-amount':
      return 'invalid-amount';
    case 'invalid-slippage':
      return 'invalid-slippage';
    case 'quote-updating':
      return 'quote-updating';
    case 'quote-failed':
      return 'quote-failed';
    case 'quote-expired':
      return 'quote-expired';
    case 'quote-superseded':
    case 'quote-direction-mismatch':
    case 'quote-asset-mismatch':
    case 'quote-amount-mismatch':
      return 'quote-mismatch';
    case 'quote-malformed':
    case 'quote-invalid-destination':
      return 'quote-malformed';
    case 'quote-missing':
    default:
      return 'quote-unavailable';
  }
}

/**
 * Evaluates direction-aware SDEX swap preparation readiness.
 * - Never interprets unknown/error/loading trustline status as confirmed missing.
 * - Sets addTrustline=true ONLY for XLM_TO_USDC when trustline absence is explicitly confirmed ('missing').
 * - When quote or quoteValidation is provided, enforces strict quotation identity, freshness,
 *   7-decimal precision, and slippage validation before authorizing preparation.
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
    isSubmitting = false,
    slippagePct,
    quote,
    quoteValidation,
    activeQuoteRequestId,
    isQuoteLoading,
    quoteError,
    expectedUsdcIssuer = TESTNET_USDC_ISSUER,
    nowMs = Date.now(),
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

  if (isSubmitting) {
    return blockedSwap(
      'submission-in-progress',
      'Swap preparation is already in progress. Wait for completion before retrying.',
      'neutral'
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

  if (slippagePct !== undefined && parseSlippageBps(slippagePct) === null) {
    return blockedSwap(
      'invalid-slippage',
      'Slippage tolerance must be greater than 0% and at most 50% (up to 2 decimal places).',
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
  } else {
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
  }

  // Strict quotation binding mode whenever quoteValidation or quote is supplied
  let validatedSnapshot: ValidatedSwapQuoteSnapshot | null = null;
  const strictQuoteMode = quoteValidation !== undefined || quote !== undefined;

  if (strictQuoteMode) {
    const qv =
      quoteValidation !== undefined && quoteValidation !== null
        ? quoteValidation
        : validateSwapQuote({
            quote,
            expectedDirection: direction,
            expectedSourceAmount: sendAmount,
            expectedUsdcIssuer,
            activeRequestId: activeQuoteRequestId,
            isQuoteLoading,
            quoteError,
            slippagePct: slippagePct ?? '1.0',
            nowMs,
          });

    if (!qv.valid || !qv.snapshot) {
      const reason = mapQuoteReasonToBlockReason(qv.reason);
      const canRefresh =
        reason === 'quote-expired' ||
        reason === 'quote-failed' ||
        reason === 'quote-malformed' ||
        reason === 'quote-unavailable';
      const tone: DisplayTone =
        reason === 'quote-updating' || reason === 'quote-unavailable' ? 'neutral' : 'warning';
      return blockedSwap(
        reason,
        qv.message ?? 'Wait for a valid live Stellar SDEX quote before preparing this swap.',
        tone,
        false,
        canRefresh
      );
    }

    // Re-verify that the validated snapshot still matches current inputs and is unexpired
    const expectedCanonical = canonicalizeStellarDecimal(sendAmount);
    if (
      qv.snapshot.direction !== direction ||
      qv.snapshot.sourceAmount !== expectedCanonical ||
      qv.snapshot.usdcIssuer !== expectedUsdcIssuer
    ) {
      return blockedSwap(
        'quote-mismatch',
        'Quote no longer matches your current swap inputs. Updating quote…',
        'warning',
        false,
        true
      );
    }
    if (nowMs >= qv.snapshot.expiresAtMs || nowMs < qv.snapshot.quotedAtMs - MAX_CLOCK_SKEW_MS) {
      return blockedSwap(
        'quote-expired',
        'This quote has expired. Refresh to get a current Stellar SDEX quote.',
        'warning',
        false,
        true
      );
    }

    validatedSnapshot = qv.snapshot;
  } else {
    const cleanMin = parseSafeDecimal(minReceived);
    const quoteReady = hasValidQuote && cleanMin !== null && compareSafeDecimals(cleanMin, '0') === 1;
    if (!quoteReady) {
      return blockedSwap(
        'quote-unavailable',
        'Wait for a valid live Stellar SDEX quote before preparing this swap.',
        'neutral',
        false,
        true
      );
    }
  }

  const addTrustline = direction === 'XLM_TO_USDC' && trustlineStatus === 'missing';
  return {
    canPrepare: true,
    addTrustline,
    requiresTrustlineDisclosure: addTrustline,
    blockReason: null,
    userMessage: null,
    canRetryLookup: false,
    canRefreshQuote: false,
    validatedSnapshot,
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
 * and direct handler invocations. Builds the preparation payload from a single
 * validated snapshot and guarantees zero preparation calls when ineligible.
 */
export async function runGuardedSwapPreparation<TResult, TPath = SdexPathAsset>(params: {
  readiness: SwapReadinessResult;
  direction: SwapDirection;
  sendAmount: string;
  destMin: string | null | undefined;
  path: TPath[];
  validatedSnapshot?: ValidatedSwapQuoteSnapshot | null;
  recheckReadiness?: () => SwapReadinessResult;
  nowMs?: number;
  onBlocked: (readiness: SwapReadinessResult) => void;
  prepareAndExecute: (payload: SwapPreparationPayload<TPath>) => Promise<TResult>;
}): Promise<TResult | null> {
  const {
    direction,
    sendAmount,
    destMin,
    path,
    onBlocked,
    prepareAndExecute,
    recheckReadiness,
    nowMs = Date.now(),
  } = params;

  const activeReadiness = recheckReadiness ? recheckReadiness() : params.readiness;
  if (!activeReadiness.canPrepare) {
    onBlocked(activeReadiness);
    return null;
  }

  const snapshot = params.validatedSnapshot ?? activeReadiness.validatedSnapshot ?? null;
  if (snapshot) {
    const canonicalExpected = canonicalizeStellarDecimal(sendAmount);
    if (
      canonicalExpected === null ||
      snapshot.direction !== direction ||
      snapshot.sourceAmount !== canonicalExpected
    ) {
      onBlocked(
        blockedSwap(
          'quote-mismatch',
          'Quote no longer matches your current swap inputs. Updating quote…',
          'warning',
          false,
          true
        )
      );
      return null;
    }
    if (nowMs >= snapshot.expiresAtMs || nowMs < snapshot.quotedAtMs - MAX_CLOCK_SKEW_MS) {
      onBlocked(
        blockedSwap(
          'quote-expired',
          'This quote has expired. Refresh to get a current Stellar SDEX quote.',
          'warning',
          false,
          true
        )
      );
      return null;
    }

    return prepareAndExecute({
      direction: snapshot.direction,
      sendAmount: snapshot.sourceAmount,
      destMin: snapshot.minReceived,
      addTrustline: snapshot.direction === 'XLM_TO_USDC' && activeReadiness.addTrustline,
      path: cloneSdexPath(snapshot.path) as unknown as TPath[],
    });
  }

  // Legacy path (used when callers do not pass a stamped quote snapshot)
  const canonicalAmount = canonicalizeStellarDecimal(sendAmount);
  const canonicalMin = canonicalizeStellarDecimal(destMin);
  if (
    canonicalAmount === null ||
    compareSafeDecimals(canonicalAmount, '0') !== 1 ||
    canonicalMin === null ||
    compareSafeDecimals(canonicalMin, '0') !== 1
  ) {
    onBlocked(
      blockedSwap(
        'quote-unavailable',
        'Wait for a valid live Stellar SDEX quote before preparing this swap.',
        'neutral',
        false,
        true
      )
    );
    return null;
  }

  return prepareAndExecute({
    direction,
    sendAmount: canonicalAmount,
    destMin: canonicalMin,
    addTrustline: direction === 'XLM_TO_USDC' && activeReadiness.addTrustline,
    path: [...path],
  });
}
