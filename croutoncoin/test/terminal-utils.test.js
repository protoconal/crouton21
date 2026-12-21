import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeTerminalCommand,
  countCommands,
  createRelaySessions,
  formatVisibleCommand,
  getAccountRole,
  navigateCommandHistory,
  parseTerminalCommand,
  recordCommandHistory,
  sessionLabel,
} from '../../src/terminal-utils.js';

test('command history recalls submitted commands, preserves drafts, and excludes credentials', () => {
  let state = { entries: [], index: 0, draft: '' };
  for (const command of ['help', '  Theme Amber  ', 'LOGIN Morrow secret', 'su x secret', 'useradd x secret', 'adduser x secret']) {
    state = recordCommandHistory(state, parseTerminalCommand(command));
  }
  assert.deepEqual(state.entries, ['help', 'Theme Amber']);

  let result = navigateCommandHistory(state, 'unfinished', -1);
  assert.equal(result.command, 'Theme Amber');
  result = navigateCommandHistory(result.state, result.command, -1);
  assert.equal(result.command, 'help');
  result = navigateCommandHistory(result.state, result.command, -1);
  assert.equal(result.command, 'help');
  result = navigateCommandHistory(result.state, result.command, 1);
  assert.equal(result.command, 'Theme Amber');
  result = navigateCommandHistory(result.state, result.command, 1);
  assert.equal(result.command, 'unfinished');
  assert.equal(navigateCommandHistory(result.state, result.command, 1).command, 'unfinished');
});

test('tab completion handles command prefixes, ambiguity, arguments, and cursor position', () => {
  const context = {
    commands: ['help', 'session', 'sessions', 'cat', 'nano', 'login', 'theme', 'connect'],
    files: ['manifest.log', 'transmission.log'],
    users: ['public', 'morrow'],
  };
  assert.deepEqual(completeTerminalCommand('  HE', 4, context), {
    value: '  help', cursor: 6, matches: ['help'],
  });
  assert.deepEqual(completeTerminalCommand('sess', 4, context), {
    value: 'session', cursor: 7, matches: ['session', 'sessions'],
  });
  assert.deepEqual(completeTerminalCommand('session', 7, context).matches, ['session', 'sessions']);
  assert.equal(completeTerminalCommand('cat m', 5, context).value, 'cat manifest.log');
  assert.equal(completeTerminalCommand('nano t', 6, context).value, 'nano transmission.log');
  assert.equal(completeTerminalCommand('login mo', 8, context).value, 'login morrow');
  assert.equal(completeTerminalCommand('theme a', 7, context).value, 'theme amber');
  assert.equal(completeTerminalCommand('connect 0', 9, context).matches.length, 9);
  assert.equal(completeTerminalCommand('session r', 9, context).value, 'session reset');
  assert.equal(completeTerminalCommand('cat m extra', 5, context).value, 'cat manifest.log extra');
  assert.equal(completeTerminalCommand('help', 2, context), null);
  assert.equal(completeTerminalCommand('login morrow sec', 16, context), null);
  assert.equal(completeTerminalCommand('unknown', 7, context), null);
  assert.equal(completeTerminalCommand('', 0, context), null);
  assert.equal(completeTerminalCommand('connect 0', 9, { ...context, commands: ['help'] }), null);
});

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
