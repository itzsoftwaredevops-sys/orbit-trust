/**
 * Framework-agnostic SDEX swap quotation & submission controller.
 * Provides synchronous invalidation on input change, AbortController cancellation,
 * monotonic request generation guarding, quote expiry tracking, and duplicate-submit locking.
 */

import {
  DEFAULT_QUOTE_MAX_AGE_MS,
  TESTNET_USDC_ISSUER,
  canonicalizeStellarDecimal,
  compareSafeDecimals,
  evaluateSwapPolicyCap,
  evaluateSwapReadiness,
  getExpectedSwapAssets,
  isValidSdexPath,
  runGuardedSwapPreparation,
  validateSwapQuote,
  type AssetLookupStatus,
  type QuoteValidationResult,
  type SdexPathAsset,
  type SwapDirection,
  type SwapQuoteRecord,
  type SwapReadinessResult,
  type TrustlineLookupStatus,
  type WalletConnectionStatus,
} from './wallet-display';

export interface TestnetPoolSummary {
  id: string;
  totalShares: string;
  reserves: Array<{ asset: string; amount: string }>;
}

export interface SwapTxSummary {
  hash: string;
  ledger: number | null;
  sent: string;
  asset: string;
  minOut: string;
  outAsset: string;
}

export interface SwapWalletSnapshot {
  publicKey: string | null;
  connectionStatus: WalletConnectionStatus;
  balanceStatus: AssetLookupStatus;
  trustlineStatus: TrustlineLookupStatus;
  xlmBalance: string | null | undefined;
  usdcBalance: string | null | undefined;
}

export interface DefiSwapControllerState {
  direction: SwapDirection;
  amount: string;
  maxCapXlm: string;
  slippagePct: string;
  quote: SwapQuoteRecord | null;
  quoteLoading: boolean;
  quoteError: string | null;
  quoteRequestId: number;
  pools: TestnetPoolSummary[];
  submitting: boolean;
  swapError: string | null;
  swapTx: SwapTxSummary | null;
  expiryTick: number;
}

export interface DefiSwapDerivedState {
  sendAssetCode: 'XLM' | 'USDC';
  recvAssetCode: 'XLM' | 'USDC';
  quoteValidation: QuoteValidationResult;
  impliedXlmValue: string | null;
  blockedByPolicy: boolean;
  minReceived: string | null;
  swapReadiness: SwapReadinessResult;
}

interface RawQuoteApiPayload {
  direction?: unknown;
  sourceAmount?: unknown;
  destinationAmount?: unknown;
  rate?: unknown;
  path?: unknown;
  usdcIssuer?: unknown;
  pools?: unknown;
}

export interface DefiSwapControllerOptions {
  fetchImpl?: typeof fetch;
  nowImpl?: () => number;
  debounceMs?: number;
  quoteMaxAgeMs?: number;
  expectedUsdcIssuer?: string;
  initialDirection?: SwapDirection;
  initialAmount?: string;
  initialMaxCapXlm?: string;
  initialSlippagePct?: string;
  onStateChange?: (state: DefiSwapControllerState) => void;
}

export interface SubmitSwapCallbacks {
  openWalletSelector: () => void;
  executeAction: (opts: {
    action: string;
    role: 'buyer';
    label: string;
    args: {
      direction: SwapDirection;
      sendAmount: string;
      destMin: string;
      addTrustline: boolean;
      path: SdexPathAsset[];
    };
  }) => Promise<{ hash: string; ledger: number | null }>;
  refreshBalance: () => Promise<void>;
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

function isValidPools(raw: unknown): raw is TestnetPoolSummary[] {
  if (!Array.isArray(raw)) return false;
  return raw.every((p) => {
    if (!p || typeof p !== 'object') return false;
    const obj = p as Record<string, unknown>;
    return (
      typeof obj.id === 'string' &&
      typeof obj.totalShares === 'string' &&
      Array.isArray(obj.reserves)
    );
  });
}

export function createDefiSwapController(options: DefiSwapControllerOptions = {}) {
  const fetchImpl = options.fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const nowImpl = options.nowImpl ?? (() => Date.now());
  const debounceMs = options.debounceMs ?? 320;
  const quoteMaxAgeMs = options.quoteMaxAgeMs ?? DEFAULT_QUOTE_MAX_AGE_MS;
  const expectedUsdcIssuer = options.expectedUsdcIssuer ?? TESTNET_USDC_ISSUER;
  const onStateChange = options.onStateChange;

  let disposed = false;
  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let expiryTimer: ReturnType<typeof setTimeout> | null = null;
  let activeAbort: AbortController | null = null;
  let inFlightSubmission = false;

  let state: DefiSwapControllerState = {
    direction: options.initialDirection ?? 'XLM_TO_USDC',
    amount: options.initialAmount ?? '5',
    maxCapXlm: options.initialMaxCapXlm ?? '25',
    slippagePct: options.initialSlippagePct ?? '1.0',
    quote: null,
    quoteLoading: false,
    quoteError: null,
    quoteRequestId: 0,
    pools: [],
    submitting: false,
    swapError: null,
    swapTx: null,
    expiryTick: 0,
  };

  function emit(patch: Partial<DefiSwapControllerState>) {
    if (disposed) return;
    state = { ...state, ...patch };
    onStateChange?.(state);
  }

  function clearDebounce() {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
  }

  function clearExpiry() {
    if (expiryTimer !== null) {
      clearTimeout(expiryTimer);
      expiryTimer = null;
    }
  }

  function abortActiveRequest() {
    if (activeAbort) {
      activeAbort.abort();
      activeAbort = null;
    }
  }

  function scheduleExpiryTick(expiresAtMs: number) {
    clearExpiry();
    const delay = Math.max(0, expiresAtMs - nowImpl());
    expiryTimer = setTimeout(() => {
      if (disposed) return;
      emit({ expiryTick: state.expiryTick + 1 });
    }, delay);
  }

  async function executeQuoteFetch(
    requestId: number,
    direction: SwapDirection,
    canonicalAmount: string
  ): Promise<void> {
    if (disposed || requestId !== state.quoteRequestId) return;

    const controller = new AbortController();
    activeAbort = controller;

    try {
      const res = await fetchImpl(
        `/api/defi/quote?direction=${direction}&amount=${encodeURIComponent(canonicalAmount)}`,
        { cache: 'no-store', signal: controller.signal }
      );
      if (disposed || requestId !== state.quoteRequestId) return;

      const json = (await res.json()) as {
        ok?: boolean;
        data?: RawQuoteApiPayload;
        error?: { message?: string };
      };
      if (disposed || requestId !== state.quoteRequestId) return;

      if (!res.ok || !json || json.ok !== true || !json.data || typeof json.data !== 'object') {
        clearExpiry();
        emit({
          quote: null,
          quoteLoading: false,
          quoteError: json?.error?.message ?? 'No live liquidity route available',
        });
        return;
      }

      const raw = json.data;
      if (isValidPools(raw.pools) && raw.pools.length > 0) {
        emit({ pools: raw.pools });
      }

      const dir =
        raw.direction === 'XLM_TO_USDC' || raw.direction === 'USDC_TO_XLM'
          ? raw.direction
          : null;
      if (
        !dir ||
        typeof raw.sourceAmount !== 'string' ||
        typeof raw.destinationAmount !== 'string' ||
        typeof raw.rate !== 'string' ||
        typeof raw.usdcIssuer !== 'string' ||
        !isValidSdexPath(raw.path)
      ) {
        clearExpiry();
        emit({
          quote: null,
          quoteLoading: false,
          quoteError: 'Received malformed SDEX quote data. Refresh to fetch a new quote.',
        });
        return;
      }

      const quotedAtMs = nowImpl();
      const expiresAtMs = quotedAtMs + quoteMaxAgeMs;
      const expectedAssets = getExpectedSwapAssets(dir, raw.usdcIssuer);
      const stamped: SwapQuoteRecord = {
        direction: dir,
        sourceAmount: raw.sourceAmount,
        destinationAmount: raw.destinationAmount,
        rate: raw.rate,
        path: raw.path.map((h) => ({ ...h })),
        usdcIssuer: raw.usdcIssuer,
        sourceAsset: expectedAssets.sourceAsset,
        destinationAsset: expectedAssets.destinationAsset,
        requestId,
        quotedAtMs,
        expiresAtMs,
      };

      // Validate identity immediately before accepting quote into state
      const check = validateSwapQuote({
        quote: stamped,
        expectedDirection: state.direction,
        expectedSourceAmount: state.amount,
        expectedUsdcIssuer,
        activeRequestId: state.quoteRequestId,
        isQuoteLoading: false,
        quoteError: null,
        slippagePct: state.slippagePct,
        nowMs: quotedAtMs,
      });

      if (!check.valid && check.reason !== 'invalid-slippage') {
        clearExpiry();
        emit({
          quote: null,
          quoteLoading: false,
          quoteError: check.message ?? 'Received mismatched SDEX quote data.',
        });
        return;
      }

      emit({
        quote: stamped,
        quoteLoading: false,
        quoteError: null,
      });
      scheduleExpiryTick(expiresAtMs);
    } catch (err) {
      if (disposed || requestId !== state.quoteRequestId || isAbortError(err)) return;
      clearExpiry();
      emit({
        quote: null,
        quoteLoading: false,
        quoteError: err instanceof Error ? err.message : 'Unable to fetch quote',
      });
    } finally {
      if (activeAbort === controller) {
        activeAbort = null;
      }
    }
  }

  /**
   * Synchronously invalidates any prior quote, cancels pending requests,
   * increments monotonic requestId, and optionally schedules a debounced fetch.
   */
  function invalidateAndSchedule(immediate = false) {
    clearDebounce();
    clearExpiry();
    abortActiveRequest();

    const nextRequestId = state.quoteRequestId + 1;
    const canonical = canonicalizeStellarDecimal(state.amount);
    const positive = canonical !== null && compareSafeDecimals(canonical, '0') === 1;

    emit({
      quoteRequestId: nextRequestId,
      quote: null,
      quoteError: null,
      quoteLoading: positive,
      swapError: null,
    });

    if (!positive || canonical === null) {
      return;
    }

    const reqDir = state.direction;
    if (immediate || debounceMs <= 0) {
      void executeQuoteFetch(nextRequestId, reqDir, canonical);
    } else {
      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void executeQuoteFetch(nextRequestId, reqDir, canonical);
      }, debounceMs);
    }
  }

  function start() {
    invalidateAndSchedule(false);
  }

  function setAmount(nextAmount: string) {
    if (state.amount === nextAmount) return;
    state = { ...state, amount: nextAmount };
    invalidateAndSchedule(false);
  }

  function setPresetAmount(preset: string) {
    state = { ...state, amount: preset };
    invalidateAndSchedule(false);
  }

  function clearAmount() {
    state = { ...state, amount: '' };
    invalidateAndSchedule(false);
  }

  function setDirection(nextDirection: SwapDirection) {
    if (state.direction === nextDirection) return;
    state = { ...state, direction: nextDirection };
    invalidateAndSchedule(false);
  }

  function flipDirection() {
    const nextDir: SwapDirection = state.direction === 'XLM_TO_USDC' ? 'USDC_TO_XLM' : 'XLM_TO_USDC';
    state = { ...state, direction: nextDir };
    invalidateAndSchedule(false);
  }

  function setMaxCapXlm(nextCap: string) {
    emit({ maxCapXlm: nextCap, swapError: null });
  }

  function setSlippagePct(nextSlippage: string) {
    emit({ slippagePct: nextSlippage, swapError: null });
  }

  function refreshQuote() {
    invalidateAndSchedule(true);
  }

  function getState(): DefiSwapControllerState {
    return state;
  }

  function getDerivedState(
    walletSnapshot: SwapWalletSnapshot,
    nowMs = nowImpl(),
    ignoreSubmissionLock = false
  ): DefiSwapDerivedState {
    const sendAssetCode = state.direction === 'XLM_TO_USDC' ? 'XLM' : 'USDC';
    const recvAssetCode = state.direction === 'XLM_TO_USDC' ? 'USDC' : 'XLM';

    const quoteValidation = validateSwapQuote({
      quote: state.quote,
      expectedDirection: state.direction,
      expectedSourceAmount: state.amount,
      expectedUsdcIssuer,
      activeRequestId: state.quoteRequestId,
      isQuoteLoading: state.quoteLoading,
      quoteError: state.quoteError,
      slippagePct: state.slippagePct,
      nowMs,
    });

    const { impliedXlmValue, blockedByPolicy } = evaluateSwapPolicyCap({
      direction: state.direction,
      sendAmount: state.amount,
      maxCapXlm: state.maxCapXlm,
      quoteValidation,
    });

    const swapReadiness = evaluateSwapReadiness({
      direction: state.direction,
      connectionStatus: walletSnapshot.connectionStatus,
      balanceStatus: walletSnapshot.balanceStatus,
      trustlineStatus: walletSnapshot.trustlineStatus,
      xlmBalance: walletSnapshot.xlmBalance,
      usdcBalance: walletSnapshot.usdcBalance,
      sendAmount: state.amount,
      hasValidQuote: quoteValidation.valid,
      minReceived: quoteValidation.snapshot?.minReceived ?? null,
      blockedByPolicy,
      policyCapXlm: state.maxCapXlm,
      isSubmitting: ignoreSubmissionLock ? false : inFlightSubmission || state.submitting,
      slippagePct: state.slippagePct,
      quoteValidation,
      expectedUsdcIssuer,
      nowMs,
    });

    return {
      sendAssetCode,
      recvAssetCode,
      quoteValidation,
      impliedXlmValue,
      blockedByPolicy,
      minReceived: quoteValidation.snapshot?.minReceived ?? null,
      swapReadiness,
    };
  }

  async function submitSwap(
    walletSnapshot: SwapWalletSnapshot,
    callbacks: SubmitSwapCallbacks
  ) {
    if (inFlightSubmission) {
      const busyMsg = 'Swap preparation is already in progress. Wait for completion before retrying.';
      emit({ swapError: busyMsg });
      return null;
    }

    emit({ swapError: null, swapTx: null });

    if (!walletSnapshot.publicKey) {
      callbacks.openWalletSelector();
      return null;
    }

    const freshNow = nowImpl();
    const derived = getDerivedState(walletSnapshot, freshNow);
    const currentAmount = state.amount;
    const currentDirection = state.direction;
    const sendCode = derived.sendAssetCode;
    const recvCode = derived.recvAssetCode;

    inFlightSubmission = true;
    let enteredPrepare = false;

    try {
      return await runGuardedSwapPreparation({
        readiness: derived.swapReadiness,
        direction: currentDirection,
        sendAmount: currentAmount,
        destMin: derived.minReceived,
        path: derived.quoteValidation.snapshot?.path ?? [],
        validatedSnapshot: derived.quoteValidation.snapshot,
        nowMs: freshNow,
        recheckReadiness: () => getDerivedState(walletSnapshot, nowImpl(), true).swapReadiness,
        onBlocked: (readiness) => {
          emit({
            swapError: readiness.userMessage ?? 'Swap preparation is currently blocked.',
          });
        },
        prepareAndExecute: async (payload) => {
          enteredPrepare = true;
          emit({ submitting: true });
          try {
            const receipt = await callbacks.executeAction({
              action: 'sdex_swap',
              role: 'buyer',
              label: `SDEX Swap (${payload.sendAmount} ${sendCode} → ${recvCode})`,
              args: {
                direction: payload.direction,
                sendAmount: payload.sendAmount,
                destMin: payload.destMin,
                addTrustline: payload.addTrustline,
                path: payload.path,
              },
            });
            emit({
              swapTx: {
                hash: receipt.hash,
                ledger: receipt.ledger,
                sent: payload.sendAmount,
                asset: sendCode,
                minOut: payload.destMin,
                outAsset: recvCode,
              },
            });
            await callbacks.refreshBalance();
            return receipt;
          } catch (err) {
            emit({
              swapError: err instanceof Error ? err.message : 'Swap failed on Stellar Testnet',
            });
            return null;
          } finally {
            emit({ submitting: false });
          }
        },
      });
    } finally {
      inFlightSubmission = false;
      if (!enteredPrepare && state.submitting) {
        emit({ submitting: false });
      }
    }
  }

  function dispose() {
    disposed = true;
    clearDebounce();
    clearExpiry();
    abortActiveRequest();
  }

  return {
    start,
    setAmount,
    setPresetAmount,
    clearAmount,
    setDirection,
    flipDirection,
    setMaxCapXlm,
    setSlippagePct,
    refreshQuote,
    getState,
    getDerivedState,
    submitSwap,
    dispose,
  };
}
