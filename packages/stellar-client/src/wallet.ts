import { Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { StellarClientError } from './errors.js';

export interface WalletConnectionInfo {
  publicKey: string;
  network: string;
  networkPassphrase: string;
  provider: 'freighter' | 'cli-testnet-keypair';
}

export interface StellarWalletAdapter {
  readonly provider: WalletConnectionInfo['provider'];
  connect(): Promise<WalletConnectionInfo>;
  disconnect(): Promise<void>;
  getPublicKey(): Promise<string>;
  getNetwork(): Promise<{ network: string; networkPassphrase: string }>;
  signTransaction(xdr: string, networkPassphrase: string): Promise<string>;
}

interface FreighterApiShape {
  isConnected(): Promise<{ isConnected: boolean }>;
  requestAccess(): Promise<{ address: string; error?: string }>;
  getNetworkDetails(): Promise<{ network: string; networkPassphrase: string; error?: string }>;
  signTransaction(
    xdr: string,
    opts: { networkPassphrase: string; address?: string }
  ): Promise<{ signedTxXdr: string; error?: string }>;
}

/**
 * Browser wallet adapter for Stellar Freighter.
 * Never handles or exposes user secret keys; enforces Testnet-only signing.
 */
export class FreighterBrowserWalletAdapter implements StellarWalletAdapter {
  public readonly provider = 'freighter' as const;
  private connectedPublicKey: string | null = null;

  private getApi(): FreighterApiShape {
    const g = globalThis as unknown as { freighterApi?: FreighterApiShape };
    if (!g.freighterApi) {
      throw new StellarClientError(
        'WALLET_UNAVAILABLE',
        'Freighter browser wallet is unavailable in this environment. Use a browser with Freighter installed or the CLI Testnet signer.'
      );
    }
    return g.freighterApi;
  }

  public async connect(): Promise<WalletConnectionInfo> {
    const api = this.getApi();
    const access = await api.requestAccess();
    if (access.error || !access.address) {
      throw new StellarClientError(
        'WALLET_REJECTED',
        access.error ?? 'User rejected Freighter wallet connection.'
      );
    }

    const net = await this.getNetwork();
    if (net.networkPassphrase !== Networks.TESTNET) {
      throw new StellarClientError(
        'WALLET_NETWORK_MISMATCH',
        `Wallet is connected to "${net.network}". Switch Freighter to Stellar Testnet before signing.`
      );
    }

    this.connectedPublicKey = access.address;
    return {
      publicKey: access.address,
      network: net.network,
      networkPassphrase: net.networkPassphrase,
      provider: this.provider,
    };
  }

  public async disconnect(): Promise<void> {
    this.connectedPublicKey = null;
  }

  public async getPublicKey(): Promise<string> {
    if (!this.connectedPublicKey) {
      const info = await this.connect();
      return info.publicKey;
    }
    return this.connectedPublicKey;
  }

  public async getNetwork(): Promise<{ network: string; networkPassphrase: string }> {
    const api = this.getApi();
    const details = await api.getNetworkDetails();
    if (details.error) {
      throw new StellarClientError('RPC_ERROR', details.error);
    }
    return {
      network: details.network,
      networkPassphrase: details.networkPassphrase,
    };
  }

  public async signTransaction(xdr: string, networkPassphrase: string): Promise<string> {
    if (networkPassphrase !== Networks.TESTNET) {
      throw new StellarClientError(
        'MAINNET_FORBIDDEN',
        'Refusing to request wallet signature for non-Testnet passphrase.'
      );
    }
    const api = this.getApi();
    const net = await this.getNetwork();
    if (net.networkPassphrase !== Networks.TESTNET) {
      throw new StellarClientError(
        'WALLET_NETWORK_MISMATCH',
        `Wallet network mismatch: expected Testnet, got "${net.network}".`
      );
    }
    const address = await this.getPublicKey();
    const res = await api.signTransaction(xdr, { networkPassphrase, address });
    if (res.error || !res.signedTxXdr) {
      throw new StellarClientError(
        'WALLET_REJECTED',
        res.error ?? 'User rejected transaction signing in Freighter.'
      );
    }
    return res.signedTxXdr;
  }
}

/**
 * Explicit server/CLI Testnet-only signer for automated integration tests and backend agents.
 * NEVER import or expose secret keys in frontend/browser bundles.
 */
export class KeypairTestnetSigner implements StellarWalletAdapter {
  public readonly provider = 'cli-testnet-keypair' as const;
  private readonly keypair: Keypair;

  constructor(secretKey: string) {
    this.keypair = Keypair.fromSecret(secretKey);
  }

  public async connect(): Promise<WalletConnectionInfo> {
    return {
      publicKey: this.keypair.publicKey(),
      network: 'TESTNET',
      networkPassphrase: Networks.TESTNET,
      provider: this.provider,
    };
  }

  public async disconnect(): Promise<void> {
    // Stateless CLI signer
  }

  public async getPublicKey(): Promise<string> {
    return this.keypair.publicKey();
  }

  public async getNetwork(): Promise<{ network: string; networkPassphrase: string }> {
    return { network: 'TESTNET', networkPassphrase: Networks.TESTNET };
  }

  public async signTransaction(xdr: string, networkPassphrase: string): Promise<string> {
    if (networkPassphrase !== Networks.TESTNET) {
      throw new StellarClientError(
        'WALLET_NETWORK_MISMATCH',
        'KeypairTestnetSigner refuses to sign transactions outside Stellar Testnet.'
      );
    }
    const tx = TransactionBuilder.fromXDR(xdr, networkPassphrase);
    tx.sign(this.keypair);
    return tx.toXDR();
  }
}
