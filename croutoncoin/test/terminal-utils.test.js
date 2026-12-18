import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countCommands,
  createRelaySessions,
  formatVisibleCommand,
  getAccountRole,
  parseTerminalCommand,
  sessionLabel,
} from '../../src/terminal-utils.js';

test('terminal command parsing preserves raw credentials while normalizing commands', () => {
  const parsed = parseTerminalCommand('  LOGIN Morrow Only  ');
  assert.deepEqual(parsed, {
    raw: 'LOGIN Morrow Only',
    rawParts: ['LOGIN', 'Morrow', 'Only'],
    input: 'login morrow only',
    verb: 'login',
    args: ['morrow', 'only'],
  });
  assert.equal(formatVisibleCommand(parsed), '> login morrow [credentials hidden]');
});

test('terminal helpers format session labels and account roles', () => {
  assert.equal(sessionLabel(0), 'PROXY');
  assert.equal(sessionLabel(7), 'RELAY 07');
  assert.equal(getAccountRole('morrow', { morrow: { role: 'morrow' } }, {}), 'morrow');
  assert.equal(getAccountRole('public', {}, {}), 'public');
  assert.equal(countCommands([
    { type: 'command', text: '> help' },
    { type: 'response', text: 'help' },
  ]), 1);
});

test('relay session creation initializes proxy and relay state', () => {
  const initialHistory = [{ type: 'prompt', text: 'start' }];
  const sessions = createRelaySessions({
    relays: [{ id: 1 }, { id: 4 }],
    initialHistory,
    relayMessages: { 1: ['one'] },
    relayCommandOutputs: { 1: { readout: ['readout'] } },
    relayFiles: { 1: { 'manifest.log': 'data' } },
  });

  assert.deepEqual(sessions[0].history, initialHistory);
  assert.equal(sessions[0].history === initialHistory, false);
  assert.equal(sessions[1].opened, false);
  assert.deepEqual(sessions[1].commandOutputs, { readout: ['readout'] });
  assert.deepEqual(sessions[1].files, {
    'transmission.log': 'one',
    'manifest.log': 'data',
  });
  assert.deepEqual(sessions[4].files, {});
});
