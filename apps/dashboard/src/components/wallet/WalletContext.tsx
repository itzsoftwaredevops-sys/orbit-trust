'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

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

interface FreighterApi {
  requestAccess(): Promise<{ address?: string; error?: string }>;
  getNetworkDetails(): Promise<{ network: string; networkPassphrase: string; error?: string }>;
  signTransaction(
    xdr: string,
    opts: { networkPassphrase: string; address?: string }
  ): Promise<{ signedTxXdr?: string; error?: string }>;
}

interface LocalEd25519Identity {
  publicKey: string;
  rawPublicKeyHex: string;
  keyPair: CryptoKeyPair;
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015';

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

export interface WalletContextValue {
  publicKey: string | null;
  mode: 'freighter' | 'browser-testnet' | null;
  xlmBalance: string | null;
  providerPublicKey: string | null;
  providerXlmBalance: string | null;
  connecting: boolean;
  walletError: string | null;
  onChainCounts: OnChainCounts;
  sessionAgents: SessionAgent[];
  sessionPolicies: SessionPolicy[];
  sessionAgreements: SessionAgreement[];
  sessionTxs: LiveTxReceipt[];
  connectFreighter: () => Promise<void>;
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

  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [mode, setMode] = useState<'freighter' | 'browser-testnet' | null>(null);
  const [xlmBalance, setXlmBalance] = useState<string | null>(null);
  const [providerPublicKey, setProviderPublicKey] = useState<string | null>(null);
  const [providerXlmBalance, setProviderXlmBalance] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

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

  const refreshCounts = useCallback(async (overridePub?: string | null) => {
    const pub = overridePub === undefined ? publicKey : overridePub;
    const qs = pub ? `?publicKey=${encodeURIComponent(pub)}` : '';
    try {
      const res = await fetch(`/api/soroban/account${qs}`, { cache: 'no-store' });
      const json = (await res.json()) as {
        ok: boolean;
        data?: { counts?: OnChainCounts; account?: { xlmBalance: string } | null };
      };
      if (json.ok && json.data) {
        if (json.data.counts) setOnChainCounts(json.data.counts);
        if (json.data.account) setXlmBalance(json.data.account.xlmBalance);
      }
    } catch {
      // Non-fatal UI refresh failure
    }
  }, [publicKey]);

  useEffect(() => {
    void refreshCounts(null);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshBalance = useCallback(async () => {
    if (publicKey) await refreshCounts(publicKey);
    if (providerPublicKey) {
      try {
        const res = await fetch(
          `/api/soroban/account?publicKey=${encodeURIComponent(providerPublicKey)}`,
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
  }, [publicKey, providerPublicKey, refreshCounts]);

  const connectFreighter = useCallback(async () => {
    setConnecting(true);
    setWalletError(null);
    try {
      const g = globalThis as unknown as { freighterApi?: FreighterApi };
      if (!g.freighterApi) {
        throw new Error(
          'Freighter extension not detected. Install Freighter or click "1-Click Testnet Wallet" to transact immediately with Friendbot XLM.'
        );
      }
      const access = await g.freighterApi.requestAccess();
      if (access.error || !access.address) {
        throw new Error(access.error ?? 'Freighter access was denied.');
      }
      const net = await g.freighterApi.getNetworkDetails();
      if (net.networkPassphrase !== TESTNET_PASSPHRASE) {
        throw new Error(`Please switch Freighter to Stellar Testnet (current: ${net.network}).`);
      }
      buyerRef.current = null;
      setPublicKey(access.address);
      setMode('freighter');
      await refreshCounts(access.address);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : 'Unable to connect Freighter');
    } finally {
      setConnecting(false);
    }
  }, [refreshCounts]);

  const createBrowserTestnetWallet = useCallback(async () => {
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
        throw new Error(fundJson.error?.message ?? 'Friendbot funding failed');
      }
      buyerRef.current = id;
      setPublicKey(id.publicKey);
      setMode('browser-testnet');
      setXlmBalance(fundJson.data?.xlmBalance ?? '10000.0000000');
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
      setProviderXlmBalance(fundJson.data?.xlmBalance ?? '10000.0000000');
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
    if (!publicKey) return;
    setConnecting(true);
    setWalletError(null);
    try {
      const res = await fetch('/api/soroban/fund-friendbot', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ publicKey }),
      });
      const json = (await res.json()) as { ok: boolean; data?: { xlmBalance: string }; error?: { message?: string } };
      if (!json.ok) throw new Error(json.error?.message ?? 'Friendbot funding failed');
      if (json.data?.xlmBalance) setXlmBalance(json.data.xlmBalance);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : 'Friendbot funding failed');
    } finally {
      setConnecting(false);
    }
  }, [publicKey]);

  const disconnect = useCallback(() => {
    buyerRef.current = null;
    setPublicKey(null);
    setMode(null);
    setXlmBalance(null);
    setWalletError(null);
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
      const sourcePublicKey = role === 'provider' ? providerPublicKey : publicKey;
      if (!sourcePublicKey) {
        throw new Error(
          role === 'provider'
            ? 'Create the Provider Testnet Wallet first to sign Provider-side escrow actions.'
            : 'Connect Freighter or click "1-Click Testnet Wallet" first.'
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

      // 2. Sign strictly inside the user's browser (Freighter OR WebCrypto Ed25519)
      let submitPayload: Record<string, unknown>;
      if (role === 'buyer' && mode === 'freighter') {
        const g = globalThis as unknown as { freighterApi?: FreighterApi };
        if (!g.freighterApi) throw new Error('Freighter wallet disconnected');
        const signed = await g.freighterApi.signTransaction(preparedXdr, {
          networkPassphrase: TESTNET_PASSPHRASE,
          address: sourcePublicKey,
        });
        if (signed.error || !signed.signedTxXdr) {
          throw new Error(signed.error ?? 'Transaction rejected in Freighter');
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
      const identity = role === 'provider' ? providerRef.current : buyerRef.current;
      if (!identity) {
        throw new Error(
          'In-browser Ed25519 signing requires the 1-Click Testnet Wallet (so your browser can sign raw attestations cleanly).'
        );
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

  return (
    <WalletContext.Provider
      value={{
        publicKey,
        mode,
        xlmBalance,
        providerPublicKey,
        providerXlmBalance,
        connecting,
        walletError,
        onChainCounts,
        sessionAgents,
        sessionPolicies,
        sessionAgreements,
        sessionTxs,
        connectFreighter,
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
