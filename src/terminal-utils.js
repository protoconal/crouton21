export const credentialCommands = new Set(['login', 'su', 'useradd', 'adduser']);

export function parseTerminalCommand(rawInput) {
  const raw = rawInput.trim();
  const rawParts = raw ? raw.split(/\s+/) : [];
  const parts = raw.toLowerCase().split(/\s+/).filter(Boolean);
  return {
    raw,
    rawParts,
    input: parts.join(' '),
    verb: parts[0] ?? '',
    args: parts.slice(1),
  };
}

export function formatVisibleCommand(command) {
  if (credentialCommands.has(command.verb)) {
    return `> ${command.verb} ${command.args[0] ?? ''} [credentials hidden]`;
  }
  return `> ${command.input}`;
}

export function recordCommandHistory(state, parsed) {
  const entries = parsed.input && !credentialCommands.has(parsed.verb)
    ? [...state.entries, parsed.raw]
    : state.entries;
  return { entries, index: entries.length, draft: '' };
}

export function navigateCommandHistory(state, current, direction) {
  if (!state.entries.length) return { state, command: current };
  const draft = state.index === state.entries.length ? current : state.draft;
  const index = Math.max(0, Math.min(state.entries.length, state.index + direction));
  return {
    state: { ...state, index, draft },
    command: index === state.entries.length ? draft : state.entries[index],
  };
}

export function completeTerminalCommand(value, cursor, { commands, files, users }) {
  const before = value.slice(0, cursor);
  const after = value.slice(cursor);
  if (after && !/^\s/.test(after)) return null;

  const match = before.match(/^(\s*)(\S*)(?:\s+(\S*))?$/);
  if (!match) return null;
  const [, leading, verb, argument] = match;
  let candidates;
  let prefix;
  let start;
  if (argument === undefined) {
    if (!verb) return null;
    candidates = commands;
    prefix = verb;
    start = leading.length;
  } else {
    if (!commands.includes(verb.toLowerCase())) return null;
    prefix = argument;
    start = cursor - prefix.length;
    switch (verb.toLowerCase()) {
      case 'cat':
      case 'nano':
        candidates = files;
        break;
      case 'login':
      case 'su':
        candidates = users;
        break;
      case 'theme':
        candidates = ['green', 'amber'];
        break;
      case 'session':
        candidates = ['reset'];
        break;
      case 'connect':
        candidates = Array.from({ length: 21 }, (_, index) => String(index + 1).padStart(2, '0'));
        break;
      default:
        return null;
    }
  }

  const matches = candidates.filter((candidate) => candidate.toLowerCase().startsWith(prefix.toLowerCase())).sort();
  if (!matches.length) return null;
  let completion = matches[0];
  for (const candidate of matches.slice(1)) {
    let length = 0;
    while (length < completion.length && completion[length].toLowerCase() === candidate[length]?.toLowerCase()) length++;
    completion = completion.slice(0, length);
  }
  return {
    value: value.slice(0, start) + completion + after,
    cursor: start + completion.length,
    matches,
  };
}

export function sessionLabel(id) {
  return id === 0 ? 'PROXY' : `RELAY ${String(id).padStart(2, '0')}`;
}

export function countCommands(history) {
  return history.filter((line) => line.type === 'command').length;
}

export function getAccountRole(activeUser, storyAccounts, customUsers) {
  return storyAccounts[activeUser]?.role
    ?? customUsers[activeUser]?.role
    ?? 'public';
}

export function createRelaySessions({
  relays,
  initialHistory,
  relayMessages,
  relayCommandOutputs,
  relayFiles,
}) {
  return {
    0: {
      history: [...initialHistory],
      scans: 0,
      opened: true,
      connections: 1,
      commandOutputs: {},
    },
    ...Object.fromEntries(relays.map(({ id }) => [
      id,
      {
        history: [],
        scans: 0,
        opened: false,
        connections: 0,
        commandOutputs: relayCommandOutputs[id] ?? {},
        files: id in relayMessages
          ? { 'transmission.log': relayMessages[id].join('\n'), ...relayFiles[id] }
          : {},
      },
    ])),
  };
}
