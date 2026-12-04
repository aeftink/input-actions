// SERVER-ONLY mock backend. Mutable in-memory "database" for the demo.
// Persists across requests for the lifetime of the Node process. Server
// Actions call into this; nothing client-side imports it.

import 'server-only';
import type {
  BankAccount,
  Comment,
  FeedTab,
  Transaction,
  User,
} from '../types';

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

/* ---------- Read-side ---------- */

export function findUserByUsername(username: string): User | null {
  const u = Object.values(db.users).find((u) => u.username === username);
  return u ? clone(u) : null;
}

export function getUser(id: string): User | null {
  const u = db.users[id];
  return u ? clone(u) : null;
}

export function listUsers(): User[] {
  return Object.values(db.users).map(clone);
}

export function getBanksForUser(userId: string): BankAccount[] {
  return Object.values(db.bankAccounts)
    .filter((b) => b.userId === userId)
    .map(clone);
}

export function getTransaction(id: string): Transaction | null {
  const t = db.transactions[id];
  return t ? clone(t) : null;
}

export function pageFeed(
  currentUserId: string,
  tab: FeedTab,
  beforeId: string | null,
  limit: number,
): { ids: string[]; reachedEnd: boolean; transactions: Transaction[]; users: User[] } {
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

  const transactions = slice
    .map((id) => db.transactions[id])
    .filter(Boolean)
    .map(clone);
  const referencedUsers = new Set<string>();
  for (const tx of transactions) {
    referencedUsers.add(tx.senderId);
    referencedUsers.add(tx.receiverId);
  }
  const users = Array.from(referencedUsers)
    .map((uid) => db.users[uid])
    .filter(Boolean)
    .map(clone);

  return {
    ids: slice,
    reachedEnd: startIdx + limit >= pool.length,
    transactions,
    users,
  };
}

export function searchTransactions(
  currentUserId: string,
  query: string,
): { ids: string[]; transactions: Transaction[]; users: User[] } {
  const q = query.trim().toLowerCase();
  if (!q) return { ids: [], transactions: [], users: [] };
  const matches: Transaction[] = [];
  for (const tx of Object.values(db.transactions)) {
    const sender = db.users[tx.senderId];
    const receiver = db.users[tx.receiverId];
    const hay = [
      tx.note,
      (tx.amountCents / 100).toFixed(2),
      sender?.firstName ?? '',
      sender?.lastName ?? '',
      receiver?.firstName ?? '',
      receiver?.lastName ?? '',
    ]
      .join(' ')
      .toLowerCase();
    if (hay.includes(q)) matches.push(tx);
  }
  matches.sort((a, b) => b.createdAt - a.createdAt);

  const referencedUsers = new Set<string>();
  for (const tx of matches) {
    referencedUsers.add(tx.senderId);
    referencedUsers.add(tx.receiverId);
  }
  const users = Array.from(referencedUsers)
    .map((uid) => db.users[uid])
    .filter(Boolean)
    .map(clone);
  // currentUserId reserved for future per-user scoring.
  void currentUserId;

  return {
    ids: matches.map((t) => t.id),
    transactions: matches.map(clone),
    users,
  };
}

/* ---------- Write-side ---------- */

export async function loginByUsername(username: string): Promise<User | null> {
  await sleep(150);
  const u = findUserByUsername(username);
  return u;
}

export async function signupNewUser(args: {
  username: string;
  firstName: string;
  lastName: string;
}): Promise<User | { error: string }> {
  await sleep(150);
  if (Object.values(db.users).some((u) => u.username === args.username)) {
    return { error: 'Username already taken' };
  }
  const id = `u-new-${++txSeq}`;
  const user: User = {
    id,
    username: args.username,
    firstName: args.firstName,
    lastName: args.lastName,
    balanceCents: 50_000,
    avatarColor: '#6680ff',
  };
  db.users[id] = user;
  return clone(user);
}

export async function toggleLike(
  txId: string,
): Promise<Transaction | { error: string }> {
  await sleep(80);
  const tx = db.transactions[txId];
  if (!tx) return { error: `No transaction ${txId}` };
  tx.likedByMe = !tx.likedByMe;
  tx.likeCount = Math.max(0, tx.likeCount + (tx.likedByMe ? 1 : -1));
  return clone(tx);
}

export async function postComment(
  txId: string,
  authorId: string,
  text: string,
): Promise<{ comment: Comment; transaction: Transaction } | { error: string }> {
  await sleep(120);
  const tx = db.transactions[txId];
  if (!tx) return { error: `No transaction ${txId}` };
  const trimmed = text.trim();
  if (!trimmed) return { error: 'Comment cannot be empty' };
  const c: Comment = {
    id: `c-${++commentSeq}`,
    authorId,
    text: trimmed,
    createdAt: Date.now(),
  };
  tx.comments = [...tx.comments, c];
  return { comment: clone(c), transaction: clone(tx) };
}

export async function createTransaction(args: {
  currentUserId: string;
  kind: 'pay' | 'request';
  amountCents: number;
  recipientId: string;
  note: string;
  applyBonus: boolean;
}): Promise<
  | { transaction: Transaction; bonusApplied: boolean; user: User; recipient: User }
  | { error: string }
> {
  await sleep(300);
  const recipient = db.users[args.recipientId];
  const sender = db.users[args.currentUserId];
  if (!recipient || !sender) return { error: 'Recipient not found' };

  // Real balance check — paying more than you have surfaces a deterministic
  // error and exercises the FSM's `failed → retry` path. No random fakery.
  if (args.kind === 'pay' && sender.balanceCents < args.amountCents) {
    const available = (sender.balanceCents / 100).toFixed(2);
    return {
      error: `Insufficient funds — your balance is $${available}.`,
    };
  }

  const id = `t-${++txSeq}`;
  const tx: Transaction = {
    id,
    senderId: args.kind === 'pay' ? args.currentUserId : args.recipientId,
    receiverId: args.kind === 'pay' ? args.recipientId : args.currentUserId,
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

  if (args.kind === 'pay') {
    sender.balanceCents -= args.amountCents;
    recipient.balanceCents += args.amountCents;
    if (args.applyBonus) {
      recipient.balanceCents += 100;
    }
  }

  return {
    transaction: clone(tx),
    bonusApplied: args.applyBonus && args.kind === 'pay',
    user: clone(sender),
    recipient: clone(recipient),
  };
}

export async function addBank(args: {
  userId: string;
  bankName: string;
  account: string;
  routing: string;
}): Promise<BankAccount | { error: string }> {
  await sleep(150);
  if (!args.bankName.trim()) return { error: 'Bank name required' };
  const id = `b-${++bankSeq}`;
  const bank: BankAccount = {
    id,
    userId: args.userId,
    bankName: args.bankName.trim(),
    accountLast4: args.account.slice(-4),
    routingLast4: args.routing.slice(-4),
  };
  db.bankAccounts[id] = bank;
  return clone(bank);
}

export async function removeBank(id: string): Promise<{ ok: true } | { error: string }> {
  await sleep(100);
  if (!db.bankAccounts[id]) return { error: 'Bank not found' };
  delete db.bankAccounts[id];
  return { ok: true };
}
