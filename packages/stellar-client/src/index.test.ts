import assert from 'node:assert/strict';
import test from 'node:test';
import { Keypair, Networks } from '@stellar/stellar-sdk';
import {
  FreighterBrowserWalletAdapter,
  KeypairTestnetSigner,
  OrbitStellarClient,
  StellarClientError,
  StructuredLogger,
  assertTestnetOnly,
  redactSecrets,
  validateContractId,
} from './index.js';

test('assertTestnetOnly rejects Mainnet passphrase, network, and URLs', () => {
  assert.throws(
    () =>
      assertTestnetOnly({
        network: 'mainnet',
        networkPassphrase: Networks.TESTNET,
        rpcUrl: 'https://soroban-testnet.stellar.org',
      }),
    (err: unknown) => err instanceof StellarClientError && err.code === 'MAINNET_FORBIDDEN'
  );

  assert.throws(
    () =>
      assertTestnetOnly({
        network: 'testnet',
        networkPassphrase: Networks.PUBLIC,
        rpcUrl: 'https://soroban-testnet.stellar.org',
      }),
    (err: unknown) => err instanceof StellarClientError && err.code === 'MAINNET_FORBIDDEN'
  );

  assert.throws(
    () =>
      assertTestnetOnly({
        network: 'testnet',
        networkPassphrase: Networks.TESTNET,
        rpcUrl: 'https://horizon.stellar.org',
      }),
    (err: unknown) => err instanceof StellarClientError && err.code === 'MAINNET_FORBIDDEN'
  );
});

test('validateContractId accepts valid Soroban C-address and rejects invalid IDs', () => {
  const client = new OrbitStellarClient();
  const xlmSac = client.getNativeAssetContractId();
  assert.equal(validateContractId(xlmSac), xlmSac);

  assert.throws(
    () => validateContractId('INVALID_CONTRACT_ID'),
    (err: unknown) => err instanceof StellarClientError && err.code === 'INVALID_CONTRACT_ID'
  );
});

test('StructuredLogger automatically redacts Stellar secret keys', () => {
  const randomSecret = Keypair.random().secret();
  const captured: string[] = [];
  const logger = new StructuredLogger('test', (line) => captured.push(line));

  logger.info(`Attempting call with ${randomSecret}`, {
    secretKey: randomSecret,
    nested: `leak=${randomSecret}`,
  });

  assert.equal(captured.length, 1);
  assert.ok(!captured[0].includes(randomSecret));
  assert.ok(redactSecrets(randomSecret).includes('[REDACTED_STELLAR_SECRET]'));
});

test('KeypairTestnetSigner refuses Mainnet passphrase and Freighter reports unavailable in Node', async () => {
  const kp = Keypair.random();
  const signer = new KeypairTestnetSigner(kp.secret());
  assert.equal(await signer.getPublicKey(), kp.publicKey());

  await assert.rejects(
    () => signer.signTransaction('AAAA', Networks.PUBLIC),
    (err: unknown) => err instanceof StellarClientError && err.code === 'WALLET_NETWORK_MISMATCH'
  );

  const freighter = new FreighterBrowserWalletAdapter();
  await assert.rejects(
    () => freighter.connect(),
    (err: unknown) => err instanceof StellarClientError && err.code === 'WALLET_UNAVAILABLE'
  );
});
