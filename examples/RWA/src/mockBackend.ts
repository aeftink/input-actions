// In-memory mock backend. Latency simulated; a small failure rate on
// transaction creation so the failed → review/submitting recovery path
// shows up without contrivance.
//
// IMPORTANT — boundary discipline: everything the backend returns is a
// deep clone of its internal record. The backend's `db` is mutable (it
// persists likes, balance changes, new transactions for the lifetime of
// the page), but anything that crosses into React state must be a fresh
// reference. Immer freezes state on every dispatch; sharing a reference
// between the backend's mutable record and a frozen state slot would
// throw "object is not extensible" on the next backend write.

import type { BankAccount, Comment, Transaction, User } from './types';

/* ---------- Private seed records (mutable, never exposed) ---------- */

const now = Date.now();
const minute = 60_000;

const seedUsers: User[] = [
  { id: 'u1', username: 'walter', firstName: 'Walter', lastName: 'White',    balanceCents: 1_240_000, avatarColor: '#3454e0' },
  { id: 'u2', username: 'skyler', firstName: 'Skyler', lastName: 'White',    balanceCents:   840_500, avatarColor: '#46c771' },
  { id: 'u3', username: 'hank',   firstName: 'Hank',   lastName: 'Schrader', balanceCents:   192_300, avatarColor: '#d1a64a' },
  { id: 'u4', username: 'marie',  firstName: 'Marie',  lastName: 'Schrader', balanceCents:    54_900, avatarColor: '#c1322d' },
  { id: 'u5', username: 'jesse',  firstName: 'Jesse',  lastName: 'Pinkman',  balanceCents:    12_400, avatarColor: '#9056d4' },
];

const seedBanks: BankAccount[] = [
  { id: 'b1', userId: 'u1', bankName: 'Albuquerque Federal', accountLast4: '4242', routingLast4: '1010' },
  { id: 'b2', userId: 'u1', bankName: 'Hugo Banking',         accountLast4: '1099', routingLast4: '0033' },
  { id: 'b3', userId: 'u2', bankName: 'Albuquerque Federal', accountLast4: '3320', routingLast4: '1010' },
];

const seedTransactions: Transaction[] = [
  { id: 't1', senderId: 'u2', receiverId: 'u1', amountCents:   2_500, note: 'Pizza',          kind: 'pay',     status: 'complete', createdAt: now -   3 * minute, likedByMe: false, likeCount: 1, comments: [] },
  { id: 't2', senderId: 'u3', receiverId: 'u4', amountCents:  18_000, note: 'Vacation share', kind: 'pay',     status: 'complete', createdAt: now -  14 * minute, likedByMe: false, likeCount: 4, comments: [
    { id: 'c-t2-1', authorId: 'u4', text: 'Thanks!', createdAt: now - 12 * minute },
    { id: 'c-t2-2', authorId: 'u3', text: 'np',      createdAt: now - 11 * minute },
  ] },
  { id: 't3',  senderId: 'u5', receiverId: 'u1', amountCents:  6_000, note: 'Lab fees',      kind: 'request', status: 'pending',  createdAt: now -  22 * minute, likedByMe: false, likeCount: 0, comments: [] },
  { id: 't4',  senderId: 'u1', receiverId: 'u3', amountCents: 45_000, note: 'Car repair',    kind: 'pay',     status: 'complete', createdAt: now -  60 * minute, likedByMe: true,  likeCount: 2, comments: [] },
  { id: 't5',  senderId: 'u4', receiverId: 'u2', amountCents:  1_100, note: 'Coffee',        kind: 'pay',     status: 'complete', createdAt: now -  80 * minute, likedByMe: false, likeCount: 0, comments: [] },
  { id: 't6',  senderId: 'u2', receiverId: 'u5', amountCents:  3_500, note: 'Lunch',         kind: 'pay',     status: 'complete', createdAt: now -  95 * minute, likedByMe: false, likeCount: 1, comments: [] },
  { id: 't7',  senderId: 'u3', receiverId: 'u1', amountCents:  2_200, note: 'Field tickets', kind: 'pay',     status: 'complete', createdAt: now - 120 * minute, likedByMe: false, likeCount: 0, comments: [] },
  { id: 't8',  senderId: 'u1', receiverId: 'u5', amountCents:  8_900, note: 'Materials',     kind: 'pay',     status: 'complete', createdAt: now - 150 * minute, likedByMe: false, likeCount: 0, comments: [] },
  { id: 't9',  senderId: 'u4', receiverId: 'u3', amountCents:  2_000, note: 'Reimbursement', kind: 'pay',     status: 'complete', createdAt: now - 200 * minute, likedByMe: false, likeCount: 0, comments: [] },
  { id: 't10', senderId: 'u5', receiverId: 'u2', amountCents:  1_500, note: 'Books',         kind: 'request', status: 'pending',  createdAt: now - 240 * minute, likedByMe: false, likeCount: 0, comments: [] },
];

// Private mutable "database." Functions below read + write this freely;
// nothing crosses to the UI without `clone()` first.
const db = {
  users: Object.fromEntries(seedUsers.map((u) => [u.id, u])),
  bankAccounts: Object.fromEntries(seedBanks.map((b) => [b.id, b])),
  transactions: Object.fromEntries(seedTransactions.map((t) => [t.id, t])),
  allTxIdsByRecency: seedTransactions
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((t) => t.id),
};

let txSeq = 1000;
let commentSeq = 5000;
let bankSeq = 100;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => structuredClone(v);

/* ---------- Snapshot for the UI's initial state ---------- */

/**
 * Deep-cloned view of the backend's records at module-load time. The UI
 * uses this to populate its initialState so historical users + transactions
 * are visible without waiting for an initial fetch. The clone is fresh —
 * Immer can freeze it without affecting the backend's mutable records.
 */
export function snapshot() {
  return {
    users: clone(db.users),
    bankAccounts: clone(db.bankAccounts),
    transactions: clone(db.transactions),
  };
}

/* ---------- Simulation knobs ---------- */

export const sim = {
  loginMs: 600,
  feedMs: 500,
  detailMs: 300,
  likeMs: 250,
  commentMs: 350,
  createTxMs: 900,
  bankMs: 400,
  createTxFailureOdds: 5,
};

/* ---------- API — every return value is cloned at the boundary ---------- */

export async function login(username: string, _password: string): Promise<User> {
  await sleep(sim.loginMs);
  const user = Object.values(db.users).find((u) => u.username === username);
  if (!user) throw new Error(`No user '${username}'`);
  return clone(user);
}

export async function signup(
  username: string,
  _password: string,
  firstName: string,
  lastName: string,
): Promise<User> {
  await sleep(sim.loginMs);
  if (Object.values(db.users).some((u) => u.username === username)) {
    throw new Error('Username already taken');
  }
  const id = `u-new-${++txSeq}`;
  const user: User = {
    id,
    username,
    firstName,
    lastName,
    balanceCents: 50_000,
    avatarColor: '#6680ff',
  };
  db.users[id] = user;
  return clone(user);
}

export async function fetchFeed(
  currentUserId: string,
  tab: 'public' | 'contacts' | 'personal',
  beforeId: string | null,
  limit: number,
): Promise<{ ids: string[]; reachedEnd: boolean }> {
  await sleep(sim.feedMs);
  let pool = db.allTxIdsByRecency;
  if (tab === 'personal') {
    pool = pool.filter((id) => {
      const t = db.transactions[id];
      return t.senderId === currentUserId || t.receiverId === currentUserId;
    });
  } else if (tab === 'contacts') {
    const contactIds = new Set<string>();
    Object.values(db.transactions).forEach((t) => {
      if (t.senderId === currentUserId) contactIds.add(t.receiverId);
      if (t.receiverId === currentUserId) contactIds.add(t.senderId);
    });
    pool = pool.filter((id) => {
      const t = db.transactions[id];
      return contactIds.has(t.senderId) || contactIds.has(t.receiverId);
    });
  }
  const startIdx = beforeId ? pool.indexOf(beforeId) + 1 : 0;
  const slice = pool.slice(startIdx, startIdx + limit);
  return { ids: slice, reachedEnd: startIdx + limit >= pool.length };
}

export async function fetchTransaction(id: string): Promise<Transaction> {
  await sleep(sim.detailMs);
  const tx = db.transactions[id];
  if (!tx) throw new Error(`No transaction ${id}`);
  return clone(tx);
}

export async function likeTransaction(id: string): Promise<Transaction> {
  await sleep(sim.likeMs);
  const tx = db.transactions[id];
  if (!tx) throw new Error(`No transaction ${id}`);
  // Persist on the backend record so re-fetches reflect it.
  tx.likedByMe = !tx.likedByMe;
  tx.likeCount = Math.max(0, tx.likeCount + (tx.likedByMe ? 1 : -1));
  return clone(tx);
}

export async function addComment(
  txId: string,
  authorId: string,
  text: string,
): Promise<Comment> {
  await sleep(sim.commentMs);
  const tx = db.transactions[txId];
  if (!tx) throw new Error(`No transaction ${txId}`);
  const c: Comment = {
    id: `c-${++commentSeq}`,
    authorId,
    text,
    createdAt: Date.now(),
  };
  tx.comments = [...tx.comments, c];
  return clone(c);
}

export async function createTransaction(args: {
  senderId: string;
  receiverId: string;
  amountCents: number;
  note: string;
  kind: 'pay' | 'request';
}): Promise<Transaction> {
  await sleep(sim.createTxMs);
  if (Math.random() * sim.createTxFailureOdds < 1) {
    throw new Error('Insufficient funds — transaction declined.');
  }
  const id = `t-${++txSeq}`;
  const tx: Transaction = {
    id,
    senderId: args.senderId,
    receiverId: args.receiverId,
    amountCents: args.amountCents,
    note: args.note || (args.kind === 'pay' ? 'Payment' : 'Request'),
    kind: args.kind,
    status: args.kind === 'pay' ? 'complete' : 'pending',
    createdAt: Date.now(),
    likedByMe: false,
    likeCount: 0,
    comments: [],
  };
  db.transactions[id] = tx;
  db.allTxIdsByRecency.unshift(id);
  // Debit/credit on the backend's user records — independent of any
  // state-side balance updates the handler also dispatches.
  if (args.kind === 'pay') {
    const sender = db.users[args.senderId];
    const receiver = db.users[args.receiverId];
    if (sender) sender.balanceCents -= args.amountCents;
    if (receiver) receiver.balanceCents += args.amountCents;
  }
  return clone(tx);
}

export async function fetchBanks(userId: string): Promise<BankAccount[]> {
  await sleep(sim.bankMs);
  return Object.values(db.bankAccounts)
    .filter((b) => b.userId === userId)
    .map(clone);
}

export async function addBank(args: {
  userId: string;
  bankName: string;
  account: string;
  routing: string;
}): Promise<BankAccount> {
  await sleep(sim.bankMs);
  const id = `b-${++bankSeq}`;
  const bank: BankAccount = {
    id,
    userId: args.userId,
    bankName: args.bankName,
    accountLast4: args.account.slice(-4),
    routingLast4: args.routing.slice(-4),
  };
  db.bankAccounts[id] = bank;
  return clone(bank);
}

export async function deleteBank(id: string): Promise<void> {
  await sleep(sim.bankMs);
  delete db.bankAccounts[id];
}

/* ---------- Real-time ticker ---------- */

const TICKER_INTERVAL_MS = 12_000;
const NOTES = [
  'Pizza',
  'Coffee',
  'Concert',
  'Movie night',
  'Birthday gift',
  'Rent share',
  'Groceries',
  'Cab fare',
];

/**
 * Periodic side-effect simulating server activity. Picks two random users
 * and creates a payment between them, then invokes the provided callback
 * with a clone of the new transaction so the UI side can dispatch it into
 * its state.
 *
 * Returns a teardown function. Callers wire this up once at app mount and
 * dispose on the equivalent of unmount. Driven by `setInterval` at the
 * module boundary — the timer's tick never crosses into the store; the
 * store only sees the resulting `Transaction` per call.
 */
export function startIncomingTicker(
  emit: (tx: Transaction) => void,
  currentUserId: string,
): () => void {
  const userIds = Object.keys(db.users).filter((u) => u !== currentUserId);
  if (userIds.length === 0) return () => {};

  const id = setInterval(() => {
    const senderId = userIds[Math.floor(Math.random() * userIds.length)];
    // 30% chance the transaction targets the current user so the demo's
    // personal feed and notifications get exercised; otherwise it's
    // between two other users.
    const receiverPool =
      Math.random() < 0.3
        ? [currentUserId]
        : userIds.filter((u) => u !== senderId);
    if (receiverPool.length === 0) return;
    const receiverId = receiverPool[Math.floor(Math.random() * receiverPool.length)];

    const amountCents = Math.round((1 + Math.random() * 49) * 100);
    const note = NOTES[Math.floor(Math.random() * NOTES.length)];
    const txId = `t-${++txSeq}`;
    const tx: Transaction = {
      id: txId,
      senderId,
      receiverId,
      amountCents,
      note,
      kind: 'pay',
      status: 'complete',
      createdAt: Date.now(),
      likedByMe: false,
      likeCount: 0,
      comments: [],
    };

    // Persist on the backend.
    db.transactions[txId] = tx;
    db.allTxIdsByRecency.unshift(txId);
    // Update sender/receiver balances on the backend records.
    if (db.users[senderId]) db.users[senderId].balanceCents -= amountCents;
    if (db.users[receiverId]) db.users[receiverId].balanceCents += amountCents;

    emit(clone(tx));
  }, TICKER_INTERVAL_MS);

  return () => clearInterval(id);
}
