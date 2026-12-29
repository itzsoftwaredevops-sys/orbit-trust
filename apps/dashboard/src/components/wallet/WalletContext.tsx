'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  createAsyncStateGuard,
  type AssetLookupStatus,
  type TrustlineLookupStatus,
  type WalletConnectionStatus,
} from '@/lib/wallet-display';

export interface LiveTxReceipt {
  id: string;
  label: string;
  action: string;
  contractId: string;
  method: string;
  hash: string;
  status: 'SUCCESS' | 'PENDING';
  ledger: number | null;
  explorerUrl: string;
  timestamp: string;
  returnValue?: unknown;
}

export interface SessionAgent {
  agentIdHex: string;
  name: string;
  role: 'BUYER' | 'PROVIDER';
  ownerPublicKey: string;
  keyCommitmentHex: string;
  metadataUri: string;
  txHash: string;
  ledger: number | null;
  explorerUrl: string;
}

export interface SessionPolicy {
  policyIdHex: string;
  agentIdHex: string;
  ownerPublicKey: string;
  maxPerTxXlm: string;
  maxCumulativeXlm: string;
  expiresAtIso: string;
  txHash: string;
  ledger: number | null;
  explorerUrl: string;
}

export interface SessionAgreement {
  agreementIdHex: string;
  buyerAgentHex: string;
  providerAgentHex: string;
  buyerOwner: string;
  providerOwner: string;
  arbitrator: string;
  amountXlm: string;
  amountStroops: string;
  taskTitle: string;
  state: 'CREATED' | 'FUNDED' | 'IN_PROGRESS' | 'EVIDENCE_SUBMITTED' | 'APPROVED' | 'SETTLED' | 'CANCELLED';
  evidenceHashHex?: string;
  txHistory: Array<{ stage: string; hash: string; ledger: number | null; explorerUrl: string }>;
}

export interface OnChainCounts {
  latestLedger: number | null;
  agentCount: number | null;
  agreementCount: number | null;
  verificationCount: number | null;
}

export type FreighterModalState = null | 'not-installed' | 'wrong-network' | 'error';

interface LocalEd25519Identity {
  publicKey: string;
  rawPublicKeyHex: string;
  keyPair: CryptoKeyPair;
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';
const WALLET_PROVIDER_KEY = 'orbit_wallet_provider';

function formatFreighterError(error: unknown, fallback: string): string {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
    return error.message;
  }
  return fallback;
}

function crc16XModem(bytes: Uint8Array): number {
  let crc = 0x0000;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let j = 0; j < 8; j++) {
      if (crc & 0x8000) crc = ((crc << 1) ^ 0x1021) & 0xffff;
      else crc = (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function encodeStellarPublicKey(rawEd25519Pub: Uint8Array): string {
  // Version byte 6 << 3 = 48 (0x30) for 'G' StrKey
  const payload = new Uint8Array(1 + 32 + 2);
  payload[0] = 6 << 3;
  payload.set(rawEd25519Pub, 1);
  const checksum = crc16XModem(payload.subarray(0, 33));
  payload[33] = checksum & 0xff;
  payload[34] = (checksum >> 8) & 0xff;
  return base32Encode(payload);
}

export function decodeStellarPublicKeyToHex(address: string): string {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of address.toUpperCase()) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) throw new Error('Invalid Stellar public key');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return bytesToHex(new Uint8Array(out.slice(1, 33)));
}

export function bytesToHex(bytes: Uint8Array | ArrayBuffer): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function sha256HexBrowser(input: string | Uint8Array): Promise<string> {
  const data = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const buf = await crypto.subtle.digest('SHA-256', data as unknown as BufferSource);
  return bytesToHex(buf);
}

export function randomHex32(): string {
  const buf = new Uint8Array(32);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

async function generateLocalIdentity(): Promise<LocalEd25519Identity> {
  const kp = (await crypto.subtle.generateKey(
    { name: 'Ed25519' },
    false,
    ['sign', 'verify']
  )) as CryptoKeyPair;
  const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  return {
    publicKey: encodeStellarPublicKey(rawPub),
    rawPublicKeyHex: bytesToHex(rawPub),
    keyPair: kp,
  };
}

async function loadFreighterSdk() {
  return import('@stellar/freighter-api');
}

export interface WalletContextValue {
  publicKey: string | null;
  mode: 'freighter' | 'browser-testnet' | null;
  xlmBalance: string | null;
  usdcBalance: string | null;
  hasUsdcTrustline: boolean;
  connectionStatus: WalletConnectionStatus;
  balanceStatus: AssetLookupStatus;
  trustlineStatus: TrustlineLookupStatus;
  balanceError: string | null;
  providerPublicKey: string | null;
  providerXlmBalance: string | null;
  connecting: boolean;
  walletError: string | null;
  freighterDetected: boolean | null;
  freighterModalState: FreighterModalState;
  freighterNetworkName: string | null;
  walletSelectorOpen: boolean;
  openWalletSelector: () => void;
  closeWalletSelector: () => void;
  onChainCounts: OnChainCounts;
  sessionAgents: SessionAgent[];
  sessionPolicies: SessionPolicy[];
  sessionAgreements: SessionAgreement[];
  sessionTxs: LiveTxReceipt[];
  connectFreighter: () => Promise<void>;
  closeFreighterModal: () => void;
  createBrowserTestnetWallet: () => Promise<string>;
  ensureProviderWallet: () => Promise<string>;
  fundActiveWallet: () => Promise<void>;
  refreshBalance: () => Promise<void>;
  refreshCounts: () => Promise<void>;
  disconnect: () => void;
  executeAction: (opts: {
    action: string;
    args: Record<string, unknown>;
    label: string;
    role?: 'buyer' | 'provider';
  }) => Promise<LiveTxReceipt>;
  signBytesEd25519: (
    message: string,
    role?: 'buyer' | 'provider'
  ) => Promise<{ publicKeyHex: string; signatureHex: string; publicKey: string }>;
  addSessionAgent: (a: SessionAgent) => void;
  addSessionPolicy: (p: SessionPolicy) => void;
  upsertSessionAgreement: (ag: SessionAgreement) => void;
  clearError: () => void;
}

const WalletContext = createContext<WalletContextValue | null>(null);

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const buyerRef = useRef<LocalEd25519Identity | null>(null);
  const providerRef = useRef<LocalEd25519Identity | null>(null);
  const activePublicKeyRef = useRef<string | null>(null);
  const activeModeRef = useRef<'freighter' | 'browser-testnet' | null>(null);
  const refreshGuardRef = useRef(createAsyncStateGuard());

  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [mode, setMode] = useState<'freighter' | 'browser-testnet' | null>(null);
  const [xlmBalance, setXlmBalance] = useState<string | null>(null);
  const [usdcBalance, setUsdcBalance] = useState<string | null>(null);
  const [hasUsdcTrustline, setHasUsdcTrustline] = useState(false);
  const [balanceStatus, setBalanceStatus] = useState<AssetLookupStatus>('idle');
  const [trustlineStatus, setTrustlineStatus] = useState<TrustlineLookupStatus>('idle');
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [providerPublicKey, setProviderPublicKey] = useState<string | null>(null);
  const [providerXlmBalance, setProviderXlmBalance] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  const [freighterDetected, setFreighterDetected] = useState<boolean | null>(null);
  const [freighterModalState, setFreighterModalState] = useState<FreighterModalState>(null);
  const [freighterNetworkName, setFreighterNetworkName] = useState<string | null>(null);
  const [walletSelectorOpen, setWalletSelectorOpen] = useState(false);

  const [onChainCounts, setOnChainCounts] = useState<OnChainCounts>({
    latestLedger: null,
    agentCount: null,
    agreementCount: null,
    verificationCount: null,
  });

  const [sessionAgents, setSessionAgents] = useState<SessionAgent[]>([]);
  const [sessionPolicies, setSessionPolicies] = useState<SessionPolicy[]>([]);
  const [sessionAgreements, setSessionAgreements] = useState<SessionAgreement[]>([]);
  const [sessionTxs, setSessionTxs] = useState<LiveTxReceipt[]>([]);

  const refreshCounts = useCallback(
    async (overridePub?: string | null) => {
      const pub = overridePub === undefined ? activePublicKeyRef.current : overridePub;
      const token = refreshGuardRef.current.begin(pub ?? null);
      const qs = pub ? `?publicKey=${encodeURIComponent(pub)}` : '';

      if (pub) {
        setBalanceStatus('loading');
        setTrustlineStatus('loading');
        setBalanceError(null);
      } else {
        setBalanceStatus('idle');
        setTrustlineStatus('idle');
        setBalanceError(null);
      }

      try {
        const [acctRes, portRes] = await Promise.allSettled([
          fetch(`/api/soroban/account${qs}`, { cache: 'no-store' }),
          pub ? fetch(`/api/defi/portfolio?publicKey=${encodeURIComponent(pub)}`, { cache: 'no-store' }) : Promise.resolve(null),
        ]);

        // Discard stale responses if wallet switched, disconnected, or unmounted
        if (!refreshGuardRef.current.isCurrent(token, pub ?? null)) return;

        let xlmResolved = false;
        let portResolved = false;

        if (acctRes.status === 'fulfilled' && acctRes.value.ok) {
          const json = (await acctRes.value.json()) as {
            ok: boolean;
            data?: { counts?: OnChainCounts; account?: { xlmBalance: string } | null };
          };
          if (!refreshGuardRef.current.isCurrent(token, pub ?? null)) return;
          if (json.ok && json.data) {
            if (json.data.counts) setOnChainCounts(json.data.counts);
            if (pub && json.data.account && typeof json.data.account.xlmBalance === 'string') {
              setXlmBalance(json.data.account.xlmBalance);
              xlmResolved = true;
            }
          }
        }

        if (pub) {
          if (portRes.status === 'fulfilled' && portRes.value && portRes.value.ok) {
            const pJson = (await portRes.value.json()) as {
              ok: boolean;
              data?: { xlmBalance?: string; usdcBalance?: string; hasUsdcTrustline?: boolean };
            };
            if (!refreshGuardRef.current.isCurrent(token, pub)) return;
            if (pJson.ok && pJson.data) {
              portResolved = true;
              if (typeof pJson.data.xlmBalance === 'string') {
                setXlmBalance(pJson.data.xlmBalance);
                xlmResolved = true;
              }
              if (typeof pJson.data.hasUsdcTrustline === 'boolean') {
                if (pJson.data.hasUsdcTrustline) {
                  setHasUsdcTrustline(true);
                  setUsdcBalance(typeof pJson.data.usdcBalance === 'string' ? pJson.data.usdcBalance : null);
                  setTrustlineStatus('active');
                } else {
                  setHasUsdcTrustline(false);
                  setUsdcBalance(null);
                  setTrustlineStatus('missing');
                }
              } else {
                setHasUsdcTrustline(false);
                setUsdcBalance(null);
                setTrustlineStatus('unknown');
              }
            }
          }

          if (!portResolved) {
            setHasUsdcTrustline(false);
            setUsdcBalance(null);
            setTrustlineStatus('error');
            setBalanceError('Unable to verify USDC trustline status.');
          }
          setBalanceStatus(xlmResolved ? 'loaded' : 'error');
          if (!xlmResolved) {
            setXlmBalance(null);
            setBalanceError('Balance unavailable. Retry connection.');
          }
        }
      } catch {
        if (!refreshGuardRef.current.isCurrent(token, pub ?? null)) return;
        if (pub) {
          setXlmBalance(null);
          setUsdcBalance(null);
          setHasUsdcTrustline(false);
          setBalanceStatus('error');
          setTrustlineStatus('error');
          setBalanceError('Unable to reach Stellar Testnet balance service.');
        }
      }
    },
    []
  );

  const openWalletSelector = useCallback(() => {
    setWalletSelectorOpen(true);
  }, []);

  const closeWalletSelector = useCallback(() => {
    setWalletSelectorOpen(false);
    setFreighterModalState(null);
  }, []);

  const closeFreighterModal = useCallback(() => {
    setFreighterModalState(null);
  }, []);

  const syncFreighterState = useCallback(
    async (opts: { restoreSession: boolean }) => {
      try {
        const freighter = await loadFreighterSdk();
        const conn = await freighter.isConnected();
        const detected = Boolean(conn.isConnected && !conn.error);
        setFreighterDetected(detected);

        if (!detected) return;

        const isCurrentFreighter = activeModeRef.current === 'freighter';
        let savedProvider: string | null = null;
        try {
          savedProvider = window.localStorage.getItem(WALLET_PROVIDER_KEY);
        } catch {
          savedProvider = null;
        }

        if (!isCurrentFreighter && !(opts.restoreSession && savedProvider === 'freighter')) {
          return;
        }

        const allowed = await freighter.isAllowed();
        if (!allowed.isAllowed || allowed.error) return;

        const addrRes = await freighter.getAddress();
        if (!addrRes.address || addrRes.error) return;

        const netRes = await freighter.getNetworkDetails();
        if (netRes.error) return;

        if (netRes.networkPassphrase !== TESTNET_PASSPHRASE) {
          refreshGuardRef.current.invalidate();
          setFreighterNetworkName(netRes.network || 'Unknown');
          if (isCurrentFreighter) {
            setFreighterModalState('wrong-network');
          }
          return;
        }

        setFreighterNetworkName(netRes.network || 'TESTNET');
        const changed =
          activePublicKeyRef.current !== addrRes.address ||
          activeModeRef.current !== 'freighter';
        buyerRef.current = null;
        activePublicKeyRef.current = addrRes.address;
        activeModeRef.current = 'freighter';
        setPublicKey(addrRes.address);
        setMode('freighter');
        if (changed) {
          // Immediately clear previous wallet balances before loading new account
          setXlmBalance(null);
          setUsdcBalance(null);
          setHasUsdcTrustline(false);
          setBalanceStatus('loading');
          setTrustlineStatus('loading');
          setBalanceError(null);
          await refreshCounts(addrRes.address);
        }
      } catch {
        // Non-fatal background check
      }
    },
    [refreshCounts]
  );

  useEffect(() => {
    void refreshCounts(null);
    void syncFreighterState({ restoreSession: true });

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void syncFreighterState({ restoreSession: true });
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    return () => {
      refreshGuardRef.current.dispose();
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [refreshCounts, syncFreighterState]);

  const refreshBalance = useCallback(async () => {
    const activePub = activePublicKeyRef.current;
    if (activePub) await refreshCounts(activePub);
    const provPub = providerRef.current?.publicKey ?? providerPublicKey;
    if (provPub) {
      try {
        const res = await fetch(
          `/api/soroban/account?publicKey=${encodeURIComponent(provPub)}`,
          { cache: 'no-store' }
        );
        const json = (await res.json()) as {
          ok: boolean;
          data?: { account?: { xlmBalance: string } | null };
        };
        if (json.ok && json.data?.account) {
          setProviderXlmBalance(json.data.account.xlmBalance);
        }
      } catch {
        // ignore
      }
    }
  }, [providerPublicKey, refreshCounts]);

  const connectFreighter = useCallback(async () => {
    setConnecting(true);
    setWalletError(null);
    setFreighterModalState(null);
    try {
      const freighter = await loadFreighterSdk();
      const conn = await freighter.isConnected();
      const hasExtension = Boolean(conn.isConnected && !conn.error);
      setFreighterDetected(hasExtension);

      if (!hasExtension) {
        setFreighterModalState('not-installed');
        return;
      }

      const access = await freighter.requestAccess();
      if (access.error || !access.address) {
        const msg = formatFreighterError(access.error, 'Freighter access was denied.');
        setWalletError(msg);
        setFreighterModalState('error');
        return;
      }

      const net = await freighter.getNetworkDetails();
      if (net.error) {
        const msg = formatFreighterError(net.error, 'Unable to read Freighter network details.');
        setWalletError(msg);
        setFreighterModalState('error');
        return;
      }

      setFreighterNetworkName(net.network || 'Unknown');
      if (net.networkPassphrase !== TESTNET_PASSPHRASE) {
        refreshGuardRef.current.invalidate();
        setFreighterModalState('wrong-network');
        return;
      }

      buyerRef.current = null;
      activePublicKeyRef.current = access.address;
      activeModeRef.current = 'freighter';
      try {
        window.localStorage.setItem(WALLET_PROVIDER_KEY, 'freighter');
      } catch {
        // ignore storage errors
      }
      setPublicKey(access.address);
      setMode('freighter');
      setXlmBalance(null);
      setUsdcBalance(null);
      setHasUsdcTrustline(false);
      setBalanceStatus('loading');
      setTrustlineStatus('loading');
      setBalanceError(null);
      setFreighterModalState(null);
      setWalletSelectorOpen(false);
      await refreshCounts(access.address);
    } catch (err) {
      const msg = formatFreighterError(
        err,
        err instanceof Error ? err.message : 'Unable to connect Freighter'
      );
      setWalletError(msg);
      setFreighterModalState('error');
    } finally {
      setConnecting(false);
    }
  }, [refreshCounts]);

  const createBrowserTestnetWallet = useCallback(async () => {
    setConnecting(true);
    setWalletError(null);
    setFreighterModalState(null);
    try {
      const id = await generateLocalIdentity();
      const fundRes = await fetch('/api/soroban/fund-friendbot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publicKey: id.publicKey }),
      });
      const fundJson = (await fundRes.json()) as {
        ok: boolean;
        data?: { xlmBalance: string };
        error?: { message?: string };
      };
      if (!fundJson.ok) {
        throw new Error(fundJson.error?.message ?? 'Friendbot funding failed');
      }
      buyerRef.current = id;
      activePublicKeyRef.current = id.publicKey;
      activeModeRef.current = 'browser-testnet';
      try {
        window.localStorage.removeItem(WALLET_PROVIDER_KEY);
      } catch {
        // ignore storage errors
      }
      setPublicKey(id.publicKey);
      setMode('browser-testnet');
      setXlmBalance(fundJson.data?.xlmBalance ?? null);
      setUsdcBalance(null);
      setHasUsdcTrustline(false);
      setBalanceStatus(fundJson.data?.xlmBalance ? 'loaded' : 'loading');
      setTrustlineStatus('loading');
      setBalanceError(null);
      setWalletSelectorOpen(false);
      await refreshCounts(id.publicKey);
      return id.publicKey;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create Testnet wallet';
      setWalletError(msg);
      throw err;
    } finally {
      setConnecting(false);
    }
  }, [refreshCounts]);

  const ensureProviderWallet = useCallback(async () => {
    if (providerRef.current) return providerRef.current.publicKey;
    setConnecting(true);
    setWalletError(null);
    try {
      const id = await generateLocalIdentity();
      const fundRes = await fetch('/api/soroban/fund-friendbot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publicKey: id.publicKey }),
      });
      const fundJson = (await fundRes.json()) as {
        ok: boolean;
        data?: { xlmBalance: string };
        error?: { message?: string };
      };
      if (!fundJson.ok) {
        throw new Error(fundJson.error?.message ?? 'Provider Friendbot funding failed');
      }
      providerRef.current = id;
      setProviderPublicKey(id.publicKey);
      setProviderXlmBalance(fundJson.data?.xlmBalance ?? null);
      return id.publicKey;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create Provider Testnet wallet';
      setWalletError(msg);
      throw err;
    } finally {
      setConnecting(false);
    }
  }, []);

  const fundActiveWallet = useCallback(async () => {
    const pub = activePublicKeyRef.current ?? publicKey;
    if (!pub) return;
    setConnecting(true);
    setWalletError(null);
    try {
      const res = await fetch('/api/soroban/fund-friendbot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publicKey: pub }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { xlmBalance: string };
        error?: { message?: string };
      };
      if (!json.ok) throw new Error(json.error?.message ?? 'Friendbot faucet funding failed');
      setXlmBalance(json.data?.xlmBalance ?? null);
      await refreshCounts(pub);
    } catch (err) {
      setWalletError(
        err instanceof Error
          ? err.message
          : 'Testnet faucet funding unavailable right now. Please try again later.'
      );
    } finally {
      setConnecting(false);
    }
  }, [publicKey, refreshCounts]);

  const disconnect = useCallback(() => {
    refreshGuardRef.current.invalidate();
    buyerRef.current = null;
    activePublicKeyRef.current = null;
    activeModeRef.current = null;
    try {
      window.localStorage.removeItem(WALLET_PROVIDER_KEY);
    } catch {
      // ignore storage errors
    }
    setPublicKey(null);
    setMode(null);
    setXlmBalance(null);
    setUsdcBalance(null);
    setHasUsdcTrustline(false);
    setBalanceStatus('idle');
    setTrustlineStatus('idle');
    setBalanceError(null);
    setWalletError(null);
    setFreighterModalState(null);
    setWalletSelectorOpen(false);
  }, []);

  const executeAction = useCallback(
    async (opts: {
      action: string;
      args: Record<string, unknown>;
      label: string;
      role?: 'buyer' | 'provider';
    }): Promise<LiveTxReceipt> => {
      setWalletError(null);
      const role = opts.role ?? 'buyer';
      const sourcePublicKey =
        role === 'provider'
          ? (providerRef.current?.publicKey ?? providerPublicKey)
          : (activePublicKeyRef.current ?? publicKey);
      const currentMode = activeModeRef.current ?? mode;

      if (!sourcePublicKey) {
        throw new Error(
          role === 'provider'
            ? 'Create the Provider Testnet Demo Wallet first to sign Provider-side escrow actions.'
            : 'Connect Freighter or click "Create Testnet Demo Wallet" first.'
        );
      }

      // 1. Prepare Soroban tx (simulate & attach footprint on server — zero signing on server)
      const prepRes = await fetch('/api/soroban/prepare', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: opts.action,
          sourcePublicKey,
          args: opts.args,
        }),
      });
      const prepJson = (await prepRes.json()) as {
        ok: boolean;
        data?: {
          preparedXdr: string;
          txHashHex: string;
          contractId: string;
          method: string;
          networkPassphrase: string;
        };
        error?: { message?: string };
      };
      if (!prepJson.ok || !prepJson.data) {
        throw new Error(prepJson.error?.message ?? 'Failed to simulate/prepare transaction');
      }

      const { preparedXdr, txHashHex, contractId, method } = prepJson.data;

      // 2. Sign strictly inside the user's browser (Freighter SDK OR WebCrypto Ed25519)
      let submitPayload: Record<string, unknown>;
      if (role === 'buyer' && currentMode === 'freighter') {
        const freighter = await loadFreighterSdk();
        const net = await freighter.getNetworkDetails();
        if (net.error || net.networkPassphrase !== TESTNET_PASSPHRASE) {
          setFreighterNetworkName(net.network || 'Unknown');
          setFreighterModalState('wrong-network');
          throw new Error('Freighter must be set to Stellar Testnet before signing.');
        }
        const signed = await freighter.signTransaction(preparedXdr, {
          networkPassphrase: TESTNET_PASSPHRASE,
          address: sourcePublicKey,
        });
        if (signed.error || !signed.signedTxXdr) {
          throw new Error(formatFreighterError(signed.error, 'Transaction rejected in Freighter'));
        }
        submitPayload = { signedXdr: signed.signedTxXdr };
      } else {
        const identity = role === 'provider' ? providerRef.current : buyerRef.current;
        if (!identity) {
          throw new Error('Browser signing key missing from memory — please reconnect wallet.');
        }
        const sigBuf = await crypto.subtle.sign(
          { name: 'Ed25519' },
          identity.keyPair.privateKey,
          hexToBytes(txHashHex) as unknown as BufferSource
        );
        submitPayload = {
          preparedXdr,
          signatureHex: bytesToHex(sigBuf),
          publicKey: identity.publicKey,
        };
      }

      // 3. Submit signed XDR to Stellar Testnet Soroban RPC & wait for ledger confirmation
      const subRes = await fetch('/api/soroban/submit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(submitPayload),
      });
      const subJson = (await subRes.json()) as {
        ok: boolean;
        data?: {
          hash: string;
          status: 'SUCCESS' | 'PENDING';
          ledger: number | null;
          explorerUrl: string;
          returnValue?: unknown;
        };
        error?: { message?: string };
      };
      if (!subJson.ok || !subJson.data) {
        throw new Error(subJson.error?.message ?? 'Transaction submission failed');
      }

      const receipt: LiveTxReceipt = {
        id: `${subJson.data.hash}-${Date.now()}`,
        label: opts.label,
        action: opts.action,
        contractId,
        method,
        hash: subJson.data.hash,
        status: subJson.data.status,
        ledger: subJson.data.ledger,
        explorerUrl: subJson.data.explorerUrl,
        timestamp: new Date().toISOString(),
        returnValue: subJson.data.returnValue,
      };
      setSessionTxs((prev) => [receipt, ...prev]);
      void refreshBalance();
      return receipt;
    },
    [mode, providerPublicKey, publicKey, refreshBalance]
  );

  const signBytesEd25519 = useCallback(
    async (message: string, role: 'buyer' | 'provider' = 'buyer') => {
      let identity = role === 'provider' ? providerRef.current : buyerRef.current;
      if (!identity && role === 'buyer' && activeModeRef.current === 'freighter') {
        // Ephemeral browser-side agent attestation key so Freighter users keep their wallet connected
        identity = await generateLocalIdentity();
      }
      if (!identity) {
        throw new Error('Please connect a wallet before signing an attestation.');
      }
      const sigBuf = await crypto.subtle.sign(
        { name: 'Ed25519' },
        identity.keyPair.privateKey,
        new TextEncoder().encode(message) as unknown as BufferSource
      );
      return {
        publicKeyHex: identity.rawPublicKeyHex,
        signatureHex: bytesToHex(sigBuf),
        publicKey: identity.publicKey,
      };
    },
    []
  );

  const addSessionAgent = useCallback((a: SessionAgent) => {
    setSessionAgents((prev) => [a, ...prev]);
  }, []);
  const addSessionPolicy = useCallback((p: SessionPolicy) => {
    setSessionPolicies((prev) => [p, ...prev]);
  }, []);
  const upsertSessionAgreement = useCallback((ag: SessionAgreement) => {
    setSessionAgreements((prev) => {
      const idx = prev.findIndex((x) => x.agreementIdHex === ag.agreementIdHex);
      if (idx === -1) return [ag, ...prev];
      const next = [...prev];
      next[idx] = ag;
      return next;
    });
  }, []);

  const connectionStatus: WalletConnectionStatus =
    freighterModalState === 'wrong-network'
      ? 'wrong-network'
      : connecting && !publicKey
        ? 'connecting'
        : publicKey
          ? 'connected'
          : 'disconnected';

  return (
    <WalletContext.Provider
      value={{
        publicKey,
        mode,
        xlmBalance,
        usdcBalance,
        hasUsdcTrustline,
        connectionStatus,
        balanceStatus,
        trustlineStatus,
        balanceError,
        providerPublicKey,
        providerXlmBalance,
        connecting,
        walletError,
        freighterDetected,
        freighterModalState,
        freighterNetworkName,
        walletSelectorOpen,
        openWalletSelector,
        closeWalletSelector,
        onChainCounts,
        sessionAgents,
        sessionPolicies,
        sessionAgreements,
        sessionTxs,
        connectFreighter,
        closeFreighterModal,
        createBrowserTestnetWallet,
        ensureProviderWallet,
        fundActiveWallet,
        refreshBalance,
        refreshCounts: () => refreshCounts(),
        disconnect,
        executeAction,
        signBytesEd25519,
        addSessionAgent,
        addSessionPolicy,
        upsertSessionAgreement,
        clearError: () => setWalletError(null),
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletContextValue {
  const ctx = useContext(WalletContext);
  if (!ctx) {
    throw new Error('useWallet must be used inside WalletProvider');
  }
  return ctx;
}
