// In-memory mock that fakes a chat server. Used by handlers.ts.
// Latency + random failures simulate real networks.

import type { Message } from './types';

const FAUX_USERS = [
  { id: 'u-ana', name: 'Ana' },
  { id: 'u-ben', name: 'Ben' },
  { id: 'u-cleo', name: 'Cleo' },
];

const STARTER_LINES: Record<string, string[]> = {
  general: [
    'morning all',
    'who broke the build :)',
    'standup in 5',
    'PR #142 ready for review',
  ],
  random: [
    'anyone else getting flaky tests on main?',
    'lunch?',
    'fun fact: the original Redux PR was 99 lines',
  ],
  releases: [
    'shipping v0.3.1 in ~10min',
    'patch released',
  ],
};

let messageSeq = 1000;

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function nextId(): string {
  return String(++messageSeq);
}

// `simulate` knobs are intentional knobs you can crank on the page later.
// For now they're constants tuned for a believable feel without overwhelming
// the demo with noise.
export const sim = {
  connectMs: 700,
  reconnectMs: 1100,
  sendMs: 350,
  historyMs: 500,
  searchMs: 400,
  createChannelMs: 600,
  // 1 in N connection attempts fails — enough to make the reconnect path real.
  connectFailureOdds: 6,
};

export async function connect(): Promise<void> {
  await delay(sim.connectMs);
  if (Math.random() * sim.connectFailureOdds < 1) {
    throw new Error('connection refused');
  }
}

export async function reconnect(): Promise<void> {
  await delay(sim.reconnectMs);
}

export async function sendMessage(
  channelId: string,
  authorId: string,
  authorName: string,
  text: string,
): Promise<Message> {
  await delay(sim.sendMs);
  return {
    id: nextId(),
    channelId,
    authorId,
    authorName,
    text,
    timestamp: Date.now(),
  };
}

export async function loadHistory(channelId: string): Promise<Message[]> {
  await delay(sim.historyMs);
  const lines = STARTER_LINES[channelId] ?? [];
  return lines.map((text, i) => ({
    id: `seed-${channelId}-${i}`,
    channelId,
    authorId: FAUX_USERS[i % FAUX_USERS.length].id,
    authorName: FAUX_USERS[i % FAUX_USERS.length].name,
    text,
    timestamp: Date.now() - (lines.length - i) * 60_000,
  }));
}

export async function searchMessages(
  query: string,
  allMessages: Message[],
  signal: AbortSignal,
): Promise<Message[]> {
  // Long delay so cancel-on-keystroke is observable in the UI.
  await delay(sim.searchMs);
  if (signal.aborted) throw new Error('aborted');
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return allMessages.filter((m) => m.text.toLowerCase().includes(q));
}

export async function createChannel(name: string): Promise<{
  id: string;
  name: string;
  topic: string;
}> {
  await delay(sim.createChannelMs);
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');
  if (!clean) throw new Error('channel name cannot be empty');
  return {
    id: clean,
    name: `# ${clean}`,
    topic: 'New channel',
  };
}

// Incoming-message ticker. Picks a random channel + author every few seconds
// and emits a message via the provided callback. Started/stopped from the
// connection FSM's transitions (see App.tsx).
export function startIncomingTicker(
  emit: (m: Message) => void,
): () => void {
  const id = setInterval(() => {
    const channels = Object.keys(STARTER_LINES);
    const channelId = channels[Math.floor(Math.random() * channels.length)];
    const user = FAUX_USERS[Math.floor(Math.random() * FAUX_USERS.length)];
    const phrases = [
      'lgtm',
      'on it',
      'will check in a bit',
      'pushed a fix',
      ':wave:',
      'docs updated',
    ];
    emit({
      id: nextId(),
      channelId,
      authorId: user.id,
      authorName: user.name,
      text: phrases[Math.floor(Math.random() * phrases.length)],
      timestamp: Date.now(),
    });
  }, 4_500);
  return () => clearInterval(id);
}

// Presence ticker: flips typing booleans on the mock users so the UI has
// motion. Independent of connection so we can keep showing names while
// disconnected.
export function startPresenceTicker(
  setTyping: (userId: string, name: string, typing: boolean) => void,
): () => void {
  for (const u of FAUX_USERS) setTyping(u.id, u.name, false);
  const id = setInterval(() => {
    const u = FAUX_USERS[Math.floor(Math.random() * FAUX_USERS.length)];
    setTyping(u.id, u.name, true);
    setTimeout(() => setTyping(u.id, u.name, false), 1_800);
  }, 3_000);
  return () => clearInterval(id);
}
