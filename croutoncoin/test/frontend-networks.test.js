import test from 'node:test';
import assert from 'node:assert/strict';
import mainnet from '../deployments/mainnet-faucet.json' with { type: 'json' };
import sepolia from '../deployments/sepolia-faucet.json' with { type: 'json' };

const account = '0x1111111111111111111111111111111111111111';
let instance = 0;

async function setup(chainId) {
  const elements = {};
  function element(id) {
    return elements[id] ??= {
      disabled: false,
      textContent: '',
      handlers: {},
      addEventListener(event, handler) { this.handlers[event] = handler; },
    };
  }
  const claim = element('#claim');
  claim.elements = { code: { value: 'still here' } };
  claim.querySelector = () => element('claim-button');
  const events = {};
  const requests = [];
  globalThis.document = { querySelector: element };
  globalThis.window = {
    ethereum: {
      on(event, handler) { events[event] = handler; },
      async request(request) {
        requests.push(request);
        if (request.method === 'eth_chainId') return chainId;
        if (request.method === 'eth_requestAccounts' || request.method === 'eth_accounts') return [account];
        if (request.method === 'eth_blockNumber') return '0x1';
        if (request.method === 'eth_estimateGas') return '0x10000';
        if (request.method === 'eth_sendTransaction') throw Object.assign(new Error('Rejected'), { code: 4001 });
        throw new Error(`Unexpected wallet method: ${request.method}`);
      },
    },
  };
  await import(`../public/main.js?test=${instance++}`);
  return { elements, events, requests };
}

for (const [name, chainId, deployment] of [
  ['mainnet', '0x1', mainnet],
  ['Sepolia', '0xaa36a7', sepolia],
]) {
  test(`claims on ${name} use that network's faucet`, async () => {
    const { elements, requests } = await setup(chainId);
    await elements['#connect'].handlers.click();
    assert.equal(elements['claim-button'].disabled, false);
    await elements['#claim'].handlers.submit({ preventDefault() {} });
    const send = requests.find((request) => request.method === 'eth_sendTransaction');
    assert.ok(send, `${elements['#result'].textContent}; methods: ${requests.map((request) => request.method).join(', ')}`);
    assert.equal(send.params[0].to.toLowerCase(), deployment.contract.toLowerCase());
    assert.equal(BigInt(send.params[0].chainId), BigInt(deployment.chainId));
  });
}

test('unsupported networks and network changes disable claims', async () => {
  const unsupported = await setup('0x89');
  await unsupported.elements['#connect'].handlers.click();
  assert.match(unsupported.elements['#result'].textContent, /Ethereum mainnet or Sepolia/);
  assert.equal(unsupported.elements['claim-button'].disabled, true);

  const connected = await setup('0x1');
  await connected.elements['#connect'].handlers.click();
  connected.events.chainChanged('0xaa36a7');
  assert.equal(connected.elements['claim-button'].disabled, true);
  await connected.elements['#claim'].handlers.submit({ preventDefault() {} });
  assert.equal(connected.requests.some((request) => request.method === 'eth_sendTransaction'), false);
});
