import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTipWallet } from '../public/tip-wallet.js';
import deployment from '../deployments/sepolia-faucet.json' with { type: 'json' };

function resolve(address) {
  return resolveTipWallet(address, deployment.contract, deployment.token);
}

test('an unconfigured or invalid tip wallet cannot be copied', () => {
  assert.deepEqual(resolve(null), { state: 'unconfigured' });
  for (const address of ['', '0xreplaceme', '0x0000000000000000000000000000000000000000', deployment.contract, deployment.token]) {
    assert.deepEqual(resolve(address), { state: 'invalid' });
  }
});

test('a valid separate tip wallet is made available in checksum format', () => {
  assert.deepEqual(resolve('0x52908400098527886e0f7030069857d2e4169ee7'), {
    state: 'ready',
    address: '0x52908400098527886E0F7030069857D2E4169EE7',
  });
});
