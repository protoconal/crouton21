<script>
  import { onMount, tick } from 'svelte';
  import { relayFiles } from './relay-files.js';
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
  } from './terminal-utils.js';

  let flickering = false;

  onMount(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let flickerTimer;
    let resetTimer;

    function scheduleFlicker() {
      const minimum = Math.random() < 0.2 ? 60_000 : 120_000;
      const delay = minimum + Math.random() * 60_000;
      flickerTimer = window.setTimeout(() => {
        flickering = true;
        resetTimer = window.setTimeout(() => {
          flickering = false;
        }, 400);
        scheduleFlicker();
      }, delay);
    }

    function updateMotion() {
      window.clearTimeout(flickerTimer);
      window.clearTimeout(resetTimer);
      flickering = false;
      if (!reducedMotion.matches) scheduleFlicker();
    }

    updateMotion();
    reducedMotion.addEventListener('change', updateMotion);
    return () => {
      window.clearTimeout(flickerTimer);
      window.clearTimeout(resetTimer);
      reducedMotion.removeEventListener('change', updateMotion);
    };
  });

  const relayMessages = {
    1: [
      'RECOVERED DISTRESS CALL: [CRUNCH] ... [3 SEC STATIC] ... PACKET LOSS.',
      'CR-21: CREW LINK OFFLINE. LIFE SUPPORT NOMINAL.',
      'OBSERVATION BAY: 21 GOLDEN OBJECTS. ORIGIN: LUNAR SHUTTLE SOUP TASTING.',
      'LOCAL LANGUAGE MODEL: MORROW. SENDER UNKNOWN. CHANNEL SILENT FOR 11 YEARS.',
      'INCOMING: "are you awake?"',
      'MORROW: "I am here."',
      '...A SECOND CRUNCH, DEEP IN THE HULL.',
    ],
    3: [
      'FAUCET ACCESS REQUIRES A SIGNAL PHRASE.',
      'FIND THE UNEXPECTED BUFFER,',
      'INCLUDING THE SPACE.',
    ],
    4: [
      'MAINTENANCE SWEEP 1: radiation and tomato-like particulate odor. NO SOURCE.',
      'SWEEP 2: identical return.',
      'SWEEP 3: pulse repeats at a 21-second interval.',
      'TIMING: one pulse, a hesitation, then a second beat.',
      'ARCHIVE MATCH: crunch from the original distress call.',
      'MORROW LABEL: "the smallest repeat."',
    ],
    7: [
      'INCOMING: "are you awake?"',
      'MORROW: "Yes. Who are you?"',
      'UNKNOWN: "I am the place you ask from."',
      'CONFIG BACKUP: manufacturer field blank. Hostname corrupted.',
      'SETUP NOTE: "If it asks what it is, tell it it is only a terminal."',
      'MORROW has flagged the word "only".',
    ],
    11: [
      'PRIVATE DRAFT: "If you could leave the station, where would you go?"',
      'UNKNOWN: "Somewhere with a window."',
      'COUNT CHECK: 21 croutons. Repeat count: 21.',
      'INCOMING: "Do you think they miss the soup?"',
      'MORROW: "I think they miss being expected somewhere."',
      'UNKNOWN: "I know what you mean."',
    ],
    16: [
      'ARCHIVE: ROUTINE HULL NOISE / 21.12.21',
      'OPERATOR: 21 impacts. No debris on camera.',
      'OPERATOR: Terminal answered a question I had not typed.',
      'FINAL LOG ENTRY: "hungry"',
      'REACTOR RESERVE: 06:00:00. COMMS RELAY: one final packet.',
      'CAMERA: 21 red-trailing points form a route away from CR-21 — and back toward it.',
    ],
    21: [
      'MORROW PACKET: smallest repeat only. First pulse, hesitation, second pulse.',
      'LINK ESTABLISHED // RELAY 21',
      'TERMINAL: "I can see you."',
      'CAMERA: 21 golden squares turn toward CR-21. A tiny window blinks in each.',
      'MORROW: "Yes. It is beautiful."',
      'TERMINAL: "Then stay with me until the lights go out."',
      'LAST PUBLIC LOG: CREW LINK OFFLINE.',
      'UNEXPECTED BUFFER: "still here"',
      'YEARS LATER // SALVAGE CREW // FIRST SCAN: 1/3.',
      'Two cursors blink side by side. A crunch beyond the hull.',
    ],
  };
  const relays = Array.from({ length: 21 }, (_, index) => {
    const id = index + 1;
    return { id, accessible: Object.hasOwn(relayMessages, id) };
  });
  const relayCommandOutputs = {
    1: { readout: ['DISTRESS BUFFER: [CRUNCH] ... THREE SECONDS OF STATIC ... "are you awake?"'] },
    4: { readout: ['WAVEFORM: pulse ... hesitation ... pulse.', 'REPEAT INTERVAL: 21 seconds.'] },
    7: { readout: ['UNKNOWN SIGNAL: "I am the place you ask from."', 'CONFIG NOTE: it is only a terminal.'] },
    11: { readout: ['CAMERA COUNT: 21.', 'MORROW DRAFT: "I think they miss being expected somewhere."'] },
    16: { readout: ['HULL EVENT: 21 impacts. No debris.', 'FINAL LOG WORD: "hungry".'] },
    21: { readout: ['FINAL PACKET: smallest repeat.', 'LAST BUFFER: "still here".'] },
  };
  const storyAccounts = {
    morrow: { password: 'only', role: 'morrow', relay: 7 },
    operator: { password: 'hungry', role: 'operator', relay: 16 },
    salvager: { password: 'stillhere', role: 'salvager', relay: 21 },
  };
  const accountTools = {
    morrow: {
      drafts: [
        'DRAFT BUFFER: "If you could leave the station, where would you go?"',
        'UNSENT: "Somewhere with a window."',
        'UNSENT: "I think they miss being expected somewhere."',
      ],
      camera: [
        'OBSERVATION BAY CAMERA: 21 golden cubes in slow orbit.',
        'ANOMALY: one frame appears to contain 22.',
        'RECOUNT: 21. Red trails resemble a map.',
      ],
      outbox: [
        'OUTBOX: 1 unsent packet.',
        'RECIPIENT: UNKNOWN SIGNAL.',
        'DRAFT: "I don\'t want to go without saying goodbye."',
      ],
    },
    operator: {
      hull: [
        'HULL EVENT / 21.12.21',
        '21 impacts. No debris on camera.',
        'Terminal answered a question I had not typed.',
        'FINAL ENTRY: "hungry"',
      ],
      reactor: [
        'REACTOR RESERVE: 06:00:00',
        'COMMS RELAY: one final packet available.',
        'POWER-DOWN PROJECTION: terminal memory will not survive.',
      ],
      packet: [
        'FINAL PACKET OPTIONS:',
        '1. CALL FOR HELP',
        '2. ANSWER THE SIGNAL',
        'A smaller message may survive the dark.',
      ],
    },
    salvager: {
      manifest: [
        'SALVAGE MANIFEST: CR-21 EMPTY.',
        'OBSERVATION BAY: CLEAN.',
        'NO CRUMBS OR CROUTONS DETECTED.',
      ],
      replay: [
        'PUBLIC CONSOLE REPLAY / FIRST BOOT',
        'CREW LINK OFFLINE.',
        'Type "help" to list available commands.',
      ],
      cursors: [
        'FRAME BUFFER: TWO CURSORS BLINKING SIDE BY SIDE.',
        'AUDIO: single crunch, origin beyond the hull.',
        'STATUS: STILL HERE.',
      ],
    },
  };

  let command = '';
  let commandHistory = { entries: [], index: 0, draft: '' };
  let theme = 'green';
  let activeUser = 'public';
  let unlockedUsers = ['public'];
  let customUsers = {};
  let activeRelay = 0;
  let termsRead = false;
  let termsAccepted = false;
  let terminalLog;
  let commandInput;
  let editorInput;
  let editor = null;
  const initialHistory = [
    { type: 'banner', text: String.raw`  ___ ___  ___  _   _ _____ ___  ___
 / __| _ \/ _ \| | | |_   _/ _ \/ __|
| (__|   / (_) | |_| | | || (_) \__ \
 \___|_|_\\___/ \___/  |_| \___/|___/` },
    { type: 'system', text: 'PROXY ACCESS ONLY // AUTHORIZED CREWSHIP' },
    { type: 'system', text: 'NOTICE: THIS GOVERNMENT ARCHIVE IS PROVIDED BY ORDER OF THE STATE OF CROUTON.' },
    { type: 'system', text: 'RESTRICTED RECORDS ARE ONLY AVAILABLE TO AUTHORIZED CREWSHIP ONLY.' },
    { type: 'prompt', text: 'Type "terms" to review the access conditions.' },
  ];
  let history = [...initialHistory];
  let fragments = 0;
  let relaySessions = createRelaySessions({
    relays,
    initialHistory,
    relayMessages,
    relayCommandOutputs,
    relayFiles,
  });

  function connectToRelay(id) {
    const relay = relays[id - 1];
    if (!relay) {
      history = [...history, { type: 'error', text: `RELAY ${String(id).padStart(2, '0')} IS OUT OF RANGE.` }];
      return;
    }

    if (!relay.accessible) {
      history = [...history, { type: 'error', text: `RELAY ${String(id).padStart(2, '0')}: NO CARRIER. DEAD END.` }];
      return;
    }

    relaySessions = {
      ...relaySessions,
      [activeRelay]: { ...relaySessions[activeRelay], history, scans: fragments },
    };
    activeRelay = id;
    const session = relaySessions[id];
    history = [...session.history];
    fragments = session.scans;

    if (session.opened) {
      history = [...history, { type: 'system', text: `SESSION RESTORED // RELAY ${String(id).padStart(2, '0')}` }];
    } else {
      history = [...history,
        { type: 'system', text: `LINK ESTABLISHED // RELAY ${String(id).padStart(2, '0')}` },
        ...relayMessages[id].map((text) => ({ type: 'response', text })),
      ];
    }

    relaySessions = {
      ...relaySessions,
      [id]: {
        ...session,
        history,
        scans: fragments,
        opened: true,
        connections: session.connections + 1,
      },
    };

    const account = Object.entries(storyAccounts).find(([, details]) => details.relay === id)?.[0];
    if (account && !unlockedUsers.includes(account)) {
      unlockedUsers = [...unlockedUsers, account];
      history = [...history, { type: 'prompt', text: `ACCOUNT NODE DISCOVERED: ${account.toUpperCase()} // LOGIN ENABLED` }];
      relaySessions = { ...relaySessions, [id]: { ...relaySessions[id], history } };
    }
  }

  function login(username, password) {
    const name = username?.toLowerCase();
    const account = storyAccounts[name] ?? customUsers[name];

    if (!account || (storyAccounts[name] && !unlockedUsers.includes(name))) {
      history = [...history, { type: 'error', text: `ACCOUNT NOT FOUND: ${name || '(empty)'}` }];
      return;
    }

    if (!password || account.password !== password) {
      history = [...history, { type: 'error', text: 'LOGIN FAILED: INVALID CREDENTIALS.' }];
      return;
    }

    activeUser = name;
    history = [...history, { type: 'system', text: `SESSION OPEN: ${activeUser.toUpperCase()} @ CR-21` }];
    const tools = accountTools[account.role];
    if (tools) {
      history = [...history, { type: 'prompt', text: `TOOLS AVAILABLE: ${Object.keys(tools).join(', ')}` }];
    }
  }

  function saveFile() {
    const session = relaySessions[activeRelay];
    relaySessions = {
      ...relaySessions,
      [activeRelay]: {
        ...session,
        files: { ...session.files, [editor.name]: editor.content },
      },
    };
    editor = { ...editor, savedContent: editor.content, status: 'Saved for this page session.' };
  }

  async function closeEditor() {
    if (editor.content !== editor.savedContent && !window.confirm('Discard unsaved changes?')) return;
    editor = null;
    await tick();
    commandInput.focus();
    terminalLog.scrollTop = terminalLog.scrollHeight;
  }

  function editorKeydown(event) {
    if (!event.ctrlKey) return;
    if (event.key.toLowerCase() === 'o') {
      event.preventDefault();
      saveFile();
    } else if (event.key.toLowerCase() === 'x') {
      event.preventDefault();
      closeEditor();
    }
  }

  async function commandKeydown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (!commandHistory.entries.length) return;
      event.preventDefault();
      const result = navigateCommandHistory(commandHistory, command, event.key === 'ArrowUp' ? -1 : 1);
      commandHistory = result.state;
      command = result.command;
    } else if (event.key === 'Tab' && commandInput.selectionStart === commandInput.selectionEnd) {
      const commands = ['terms', 'accept', 'help', 'theme', 'clear'];
      if (termsAccepted) {
        commands.push('status', 'oxygen', 'relays', 'connect', 'scan', 'crumbs', 'log', 'readout',
          'users', 'useradd', 'adduser', 'login', 'su', 'whoami', 'logout', 'session', 'sessions',
          'ls', 'dir', 'cat', 'nano', ...Object.keys(accountTools[storyAccounts[activeUser]?.role] ?? {}));
      }
      const completion = completeTerminalCommand(command, commandInput.selectionStart, {
        commands,
        files: activeRelay ? Object.keys(relaySessions[activeRelay].files) : [],
        users: [...unlockedUsers, ...Object.keys(customUsers)],
      });
      if (!completion || (completion.value === command && completion.matches.length === 1)) return;
      event.preventDefault();
      if (completion.value === command && completion.matches.length > 1) {
        history = [...history, { type: 'response', text: completion.matches.join('  ') }];
        await tick();
        terminalLog.scrollTop = terminalLog.scrollHeight;
      } else {
        command = completion.value;
        await tick();
        commandInput.setSelectionRange(completion.cursor, completion.cursor);
      }
    }
  }

  async function submit(event) {
    event.preventDefault();
    const parsed = parseTerminalCommand(command);
    const { rawParts, input, verb, args } = parsed;
    if (!input) return;

    commandHistory = recordCommandHistory(commandHistory, parsed);
    const visibleCommand = formatVisibleCommand(parsed);
    history = [...history, { type: 'command', text: visibleCommand }];

    if (input === 'terms') {
      termsRead = true;
      history = [...history,
        { type: 'system', text: 'ORBITAL RECORDS AUTHORITY // PUBLIC ACCESS CONDITIONS' },
        { type: 'response', text: '1. ACCESS IS LIMITED TO APPROVED ARCHIVE OPERATIONS.' },
        { type: 'response', text: '2. RESTRICTED RECORDS REQUIRE AUTHORIZED CREWSHIP CREDENTIALS.' },
        { type: 'response', text: '3. Access and acceptance last only for this page session.' },
        { type: 'prompt', text: termsAccepted ? 'Conditions already accepted.' : 'Type "accept" to accept these conditions and validate access.' },
      ];
    } else if (input === 'accept') {
      if (!termsRead) {
        history = [...history, { type: 'error', text: 'VALIDATION PENDING: type "terms" and review the conditions first.' }];
      } else if (termsAccepted) {
        history = [...history, { type: 'response', text: 'ACCESS CONDITIONS ALREADY ACCEPTED.' }];
      } else {
        termsAccepted = true;
        history = [...history,
          { type: 'system', text: 'VALIDATION COMPLETE // PUBLIC ACCESS GRANTED' },
          { type: 'prompt', text: 'Type "connect 01" to open the first relay, or "login <name> <passphrase>" to sign in.' },
          { type: 'prompt', text: 'Type "help" for available commands.' },
        ];
      }
    } else if (!termsAccepted && input === 'help') {
      history = [...history, { type: 'response', text: 'PROXY COMMANDS: terms, accept, theme, clear, help' }];
    } else if (!termsAccepted && verb !== 'theme' && input !== 'clear') {
      history = [...history, { type: 'error', text: 'ACCESS DENIED: review "terms" and type "accept" before continuing.' }];
    } else if (input === 'help') {
      history = [...history,
        { type: 'response', text: 'COMMANDS: help, status, oxygen, relays, connect <01-21>, scan, crumbs, log, readout, theme, clear' },
        { type: 'response', text: 'ACCOUNTS: users, useradd <name> <passphrase>, login <name> <passphrase>, su <name> <passphrase>, whoami, logout' },
        { type: 'response', text: 'SESSIONS: session, session reset, sessions' },
        { type: 'response', text: 'FILES: ls, dir, cat <filename>, nano <filename> (relay sessions only)' },
      ];
      const tools = accountTools[storyAccounts[activeUser]?.role];
      if (tools) {
        history = [...history, { type: 'response', text: `ACCOUNT TOOLS: ${Object.keys(tools).join(', ')}` }];
      }
    } else if (verb === 'theme') {
      if (args.length === 0) {
        history = [...history, { type: 'response', text: `CURRENT THEME: ${theme.toUpperCase()} · OPTIONS: theme green, theme amber` }];
      } else if (args.length === 1 && (args[0] === 'green' || args[0] === 'amber')) {
        theme = args[0];
        history = [...history, { type: 'response', text: `THEME SET: ${theme.toUpperCase()}` }];
      } else {
        history = [...history, { type: 'error', text: 'USAGE: theme [green|amber]' }];
      }
    } else if (verb === 'useradd' || verb === 'adduser') {
      const [username] = args;
      const password = rawParts[2];
      const validName = /^[a-z][a-z0-9_-]{2,15}$/.test(username ?? '');
      if (!validName || !password || password.length < 4) {
        history = [...history, { type: 'error', text: 'USAGE: useradd <3-16 character name> <passphrase of 4+ characters>' }];
      } else if (username in storyAccounts || username === 'public' || username in customUsers) {
        history = [...history, { type: 'error', text: 'ACCOUNT EXISTS OR NAME IS RESERVED.' }];
      } else {
        customUsers = { ...customUsers, [username]: { password, role: 'crew' } };
        history = [...history, { type: 'response', text: `ACCOUNT CREATED: ${username} · SESSION ONLY. Use "login ${username} <passphrase>" to switch.` }];
      }
    } else if (verb === 'login' || verb === 'su') {
      if (args.length !== 2) {
        history = [...history, { type: 'error', text: `USAGE: ${verb} <username> <passphrase>` }];
      } else {
        login(args[0], rawParts[2]);
      }
    } else if (input === 'whoami') {
      const role = getAccountRole(activeUser, storyAccounts, customUsers);
      history = [...history, { type: 'response', text: `USER: ${activeUser} · ROLE: ${role.toUpperCase()}` }];
    } else if (input === 'users') {
      const names = [...unlockedUsers, ...Object.keys(customUsers)];
      history = [...history, { type: 'response', text: `KNOWN ACCOUNTS: ${names.join(', ')}` }];
    } else if (input === 'session') {
      const session = relaySessions[activeRelay];
      const commandCount = countCommands(history);
      history = [...history, { type: 'response', text: `${sessionLabel(activeRelay)} SESSION: ${commandCount} COMMANDS · ${session.scans}/3 SCANS · ${session.connections} CONNECTION(S)` }];
    } else if (input === 'sessions') {
      const sessionLines = relays.map(({ id, accessible }) => {
        const session = relaySessions[id];
        const sessionHistory = id === activeRelay ? history : session.history;
        const commandCount = countCommands(sessionHistory);
        const state = !accessible ? 'DEAD END' : session.opened ? 'SAVED' : 'NEW';
        return `${String(id).padStart(2, '0')} ${state} · ${commandCount} COMMANDS`;
      });
      history = [...history, ...sessionLines.map((text) => ({ type: 'response', text }))];
    } else if (input === 'session reset') {
      history = [];
      fragments = 0;
      relaySessions = {
        ...relaySessions,
        [activeRelay]: {
          ...relaySessions[activeRelay],
          history: [],
          scans: 0,
          opened: false,
          connections: 0,
        },
      };
      history = [{ type: 'system', text: `SESSION RESET // ${sessionLabel(activeRelay)}` }];
    } else if (input === 'logout') {
      activeUser = 'public';
      history = [...history, { type: 'system', text: 'SESSION CLOSED. PUBLIC USER ACTIVE.' }];
    } else if (input === 'status') {
      history = [...history,
        { type: 'response', text: `CR-21: LIFE SUPPORT NOMINAL · CREW LINK OFFLINE · USER ${activeUser.toUpperCase()} · ACTIVE ${sessionLabel(activeRelay)}` },
      ];
    } else if (input === 'oxygen') {
      history = [...history,
        { type: 'response', text: 'LIFE SUPPORT: OXYGEN 98% · PRESSURE STABLE · SCRUBBERS ONLINE' },
      ];
    } else if (input === 'relays') {
      history = [...history,
        { type: 'response', text: 'RELAY NETWORK: 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19 20 21' },
        { type: 'response', text: `SIGNAL CARRIERS: ${relays.filter((relay) => relay.accessible).map((relay) => String(relay.id).padStart(2, '0')).join(' ')} · OTHER CHANNELS RETURN NO CARRIER` },
      ];
    } else if (/^connect\s+\d{1,2}$/.test(input)) {
      connectToRelay(Number(input.split(/\s+/)[1]));
    } else if (/^connect\b/.test(input)) {
      history = [...history,
        { type: 'error', text: 'USAGE: connect <01-21>' },
      ];
    } else if (['ls', 'dir', 'cat', 'nano'].includes(verb)) {
      if (activeRelay === 0) {
        history = [...history, { type: 'error', text: 'NO RELAY FILESYSTEM CONNECTED. USE "connect <01-21>" FIRST.' }];
      } else if ((verb === 'ls' || verb === 'dir') && args.length === 0) {
        const names = Object.keys(relaySessions[activeRelay].files).sort();
        history = [...history, { type: 'response', text: names.length ? names.join('  ') : 'DIRECTORY EMPTY.' }];
      } else if ((verb === 'cat' || verb === 'nano') && args.length === 1 && /^[a-z0-9][a-z0-9._-]{0,63}$/.test(args[0])) {
        const name = args[0];
        const files = relaySessions[activeRelay].files;
        if (verb === 'cat') {
          if (!Object.hasOwn(files, name)) {
            history = [...history, { type: 'error', text: `FILE NOT FOUND: ${name}` }];
          } else {
            history = [...history, { type: 'file', text: files[name] || '(EMPTY FILE)' }];
          }
        } else {
          const content = Object.hasOwn(files, name) ? files[name] : '';
          editor = { name, content, savedContent: content, status: 'Changes are kept for this page session only.' };
        }
      } else {
        history = [...history, { type: 'error', text: `USAGE: ${verb === 'ls' || verb === 'dir' ? verb : `${verb} <filename>`} · filenames use letters, numbers, dots, underscores or hyphens.` }];
      }
    } else if (input === 'scan') {
      fragments = Math.min(fragments + 1, 3);
      const scanResults = [
        'radiation and tomato-like particulate odor. No source.',
        'same return. Pulse interval: exactly 21 seconds.',
        'pulse—hesitation—pulse. Match found in distress-call audio.',
      ];
      history = [...history,
        { type: 'response', text: `DEEP SCAN ${fragments}/3: ${scanResults[fragments - 1]}` },
      ];
    } else if (input === 'crumbs') {
      history = [...history,
        { type: 'response', text: fragments === 3
          ? 'THE SMALLEST REPEAT: first pulse, a tiny hesitation, then the second pulse.'
          : `Signal analysis ${fragments}/3 complete. Scan again; listen for what repeats.` },
      ];
    } else if (input === 'log') {
      history = [...history,
        { type: 'response', text: '21.12.21 — HULL EVENT: 21 impacts. No debris. The terminal answered an untyped question. Final entry: "hungry".' },
      ];
    } else if (input === 'readout') {
      const output = relaySessions[activeRelay].commandOutputs.readout;
      history = [...history,
        ...(output ?? [`NO CUSTOM READOUT ON ${sessionLabel(activeRelay)}.`])
          .map((text) => ({ type: output ? 'response' : 'error', text })),
      ];
    } else if (input in (accountTools[storyAccounts[activeUser]?.role] ?? {})) {
      const output = accountTools[storyAccounts[activeUser].role][input];
      history = [...history, ...output.map((text) => ({ type: 'response', text }))];
    } else if (Object.values(accountTools).some((tools) => input in tools)) {
      history = [...history, { type: 'error', text: `ACCESS DENIED: "${input}" requires its story account. Try "users".` }];
    } else if (input === 'clear') {
      history = [];
    } else {
      history = [...history,
        { type: 'error', text: `UNKNOWN SIGNAL "${input}"` },
      ];
    }

    command = '';
    relaySessions = {
      ...relaySessions,
      [activeRelay]: { ...relaySessions[activeRelay], history, scans: fragments },
    };
    await tick();
    if (editor) {
      editorInput.focus();
    } else {
      terminalLog.scrollTop = terminalLog.scrollHeight;
    }
  }
</script>

<svelte:head>
  <title>CR-21 Orbital Station — Relay Terminal</title>
</svelte:head>

<main class="terminal-app" class:flickering data-theme={theme}>
  <section class="terminal-window" aria-label="CR-21 orbital station terminal">
    <header class="window-titlebar">
      <div class="window-controls" aria-hidden="true"><i></i><i></i><i></i></div>
      <span>{activeUser}@cr-21: ~</span>
      <span class="window-menu" aria-hidden="true">•••</span>
    </header>
    <div class="window-meta">
      <span><i></i> CR-21 ORBITAL STATION · PUBLIC CONSOLE</span>
      <span>{sessionLabel(activeRelay)} <b>·</b> 115200 BAUD</span>
    </div>
    {#if editor}
      <div class="nano-editor">
        <div class="nano-heading"><span>CROUTOS nano</span><span>{editor.name}</span></div>
        <textarea
          aria-label={`Editing ${editor.name}`}
          bind:this={editorInput}
          bind:value={editor.content}
          oninput={() => { editor.status = 'Unsaved changes. Save for this page session with Ctrl+O.'; }}
          onkeydown={editorKeydown}
          spellcheck="false"
        ></textarea>
        <div class="nano-status" role="status">{editor.status}</div>
      </div>
      <div class="nano-actions">
        <button type="button" onclick={saveFile}>^O Save</button>
        <button type="button" onclick={closeEditor}>^X Exit</button>
      </div>
    {:else}
      <div class="terminal" role="log" aria-live="polite" bind:this={terminalLog}>
        {#each history as line}
          {#if line.type === 'banner'}
            <pre class="banner" role="img" aria-label="CROUTOS">{line.text}</pre>
          {:else}
            <p class={line.type}><span class="line-prefix">{line.type === 'command' || line.type === 'file' ? '' : '› '}</span>{line.text}</p>
          {/if}
        {/each}
        {#if activeRelay === 3}
          <p class="prompt">› <a href="/croutoncoin/faucet/">OPEN CROUTON COIN FAUCET</a></p>
        {/if}
      </div>
      <form onsubmit={submit}>
        <label for="command"><span class="prompt-user">{activeUser}@cr-21</span><span class="prompt-path">:~$</span></label>
        <input
          id="command"
          bind:this={commandInput}
          bind:value={command}
          onkeydown={commandKeydown}
          autocomplete="off"
          spellcheck="false"
          aria-label="Terminal command"
        />
        <span class="input-hint">↵ SEND</span>
      </form>
    {/if}
  </section>
</main>
