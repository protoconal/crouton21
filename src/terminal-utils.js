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
