import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createBlock } from '@ethereumjs/block';
import { Common, Hardfork, Mainnet } from '@ethereumjs/common';
import { createAccount, createAddressFromString } from '@ethereumjs/util';
import { createVM } from '@ethereumjs/vm';
import { Interface, concat, getBytes, hexlify, parseEther } from 'ethers';
import solc from 'solc';

const require = createRequire(import.meta.url);
const sources = Object.fromEntries(['CroutonCoin.sol', 'CroutonFaucet.sol'].map((name) => [
  name, { content: readFileSync(new URL(`../contracts/${name}`, import.meta.url), 'utf8') },
]));
const compilerInput = {
  language: 'Solidity',
  sources,
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'shanghai',
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
  },
};
const compiled = JSON.parse(solc.compile(JSON.stringify(compilerInput), {
  import: (path) => {
    try { return { contents: readFileSync(require.resolve(path), 'utf8') }; }
    catch (error) { return { error: error.message }; }
  },
}));
const errors = (compiled.errors ?? []).filter((error) => error.severity === 'error');
if (errors.length) throw new Error(errors.map((error) => error.formattedMessage).join('\n'));

async function setup() {
  const common = new Common({ chain: Mainnet, hardfork: Hardfork.Shanghai });
  const vm = await createVM({ common });
  const owner = createAddressFromString('0x1111111111111111111111111111111111111111');
  const alice = createAddressFromString('0x2222222222222222222222222222222222222222');
  const bob = createAddressFromString('0x3333333333333333333333333333333333333333');
  for (const address of [owner, alice, bob]) {
    await vm.stateManager.putAccount(address, createAccount({ balance: parseEther('100') }));
  }
  const tokenBuild = compiled.contracts['CroutonCoin.sol'].CroutonCoin;
  const faucetBuild = compiled.contracts['CroutonFaucet.sol'].CroutonFaucet;
  const tokenAbi = new Interface(tokenBuild.abi);
  const faucetAbi = new Interface(faucetBuild.abi);
  async function execute(caller, to, data, timestamp = 1000n, isStatic = false) {
    return vm.evm.runCall({
      caller, origin: caller, to, data: getBytes(data), gasLimit: 15_000_000n, isStatic,
      block: createBlock({ header: { number: 1n, timestamp } }, { common }),
    });
  }
  async function deploy(build, abi, args) {
    const data = concat([`0x${build.evm.bytecode.object}`, abi.encodeDeploy(args)]);
    const result = await execute(owner, undefined, data);
    assert.equal(result.execResult.exceptionError, undefined);
    return result.createdAddress;
  }
  const token = await deploy(tokenBuild, tokenAbi, [owner.toString()]);
  const faucet = await deploy(faucetBuild, faucetAbi, [token.toString()]);
  async function invoke(caller, to, abi, name, args = [], timestamp = 1000n, isStatic = false) {
    return execute(caller, to, abi.encodeFunctionData(name, args), timestamp, isStatic);
  }
  async function read(to, abi, name, args = []) {
    const result = await invoke(owner, to, abi, name, args, 1000n, true);
    assert.equal(result.execResult.exceptionError, undefined);
    return abi.decodeFunctionResult(name, hexlify(result.execResult.returnValue))[0];
  }
  return { owner, alice, bob, token, faucet, tokenAbi, faucetAbi, execute, invoke, read };
}

test('claims enforce the phrase, exact cooldown, and independent wallets on-chain', async () => {
  const c = await setup();
  assert.equal(await c.read(c.token, c.tokenAbi, 'totalSupply'), parseEther('21000000'));
  const empty = await c.invoke(c.alice, c.faucet, c.faucetAbi, 'claim', ['still here']);
  assert.ok(empty.execResult.exceptionError);
  const funded = await c.invoke(c.owner, c.token, c.tokenAbi, 'transfer', [c.faucet.toString(), parseEther('20')]);
  assert.equal(funded.execResult.exceptionError, undefined);
  const wrong = await c.invoke(c.alice, c.faucet, c.faucetAbi, 'claim', ['wrong phrase']);
  assert.ok(wrong.execResult.exceptionError);
  const claim = await c.invoke(c.alice, c.faucet, c.faucetAbi, 'claim', ['still here']);
  assert.equal(claim.execResult.exceptionError, undefined);
  const amount = await c.read(c.token, c.tokenAbi, 'balanceOf', [c.alice.toString()]);
  assert.ok([parseEther('3'), parseEther('4'), parseEther('5')].includes(amount));
  const [, topics, data] = claim.execResult.logs.find(([address]) => hexlify(address).toLowerCase() === c.faucet.toString().toLowerCase());
  const event = c.faucetAbi.parseLog({ topics: topics.map(hexlify), data: hexlify(data) });
  assert.equal(event.name, 'Claimed');
  assert.equal(event.args.recipient.toLowerCase(), c.alice.toString().toLowerCase());
  assert.equal(event.args.amount, amount);
  assert.equal(await c.read(c.faucet, c.faucetAbi, 'nextClaimAt', [c.alice.toString()]), 1900n);
  const early = await c.invoke(c.alice, c.faucet, c.faucetAbi, 'claim', ['still here'], 1899n);
  assert.ok(early.execResult.exceptionError);
  const other = await c.invoke(c.bob, c.faucet, c.faucetAbi, 'claim', ['still here']);
  assert.equal(other.execResult.exceptionError, undefined);
  const later = await c.invoke(c.alice, c.faucet, c.faucetAbi, 'claim', ['still here'], 1900n);
  assert.equal(later.execResult.exceptionError, undefined);
  const withdrawal = await c.execute(c.owner, c.faucet, '0x3ccfd60b');
  assert.ok(withdrawal.execResult.exceptionError);
});

test('a remaining balance of three tokens is paid in full', async () => {
  const c = await setup();
  const funded = await c.invoke(c.owner, c.token, c.tokenAbi, 'transfer', [c.faucet.toString(), parseEther('3')]);
  assert.equal(funded.execResult.exceptionError, undefined);
  const claim = await c.invoke(c.alice, c.faucet, c.faucetAbi, 'claim', ['still here']);
  assert.equal(claim.execResult.exceptionError, undefined);
  assert.equal(await c.read(c.token, c.tokenAbi, 'balanceOf', [c.alice.toString()]), parseEther('3'));
  const empty = await c.invoke(c.bob, c.faucet, c.faucetAbi, 'claim', ['still here']);
  assert.ok(empty.execResult.exceptionError);
});
