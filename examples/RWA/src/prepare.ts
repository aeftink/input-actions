import type { AppState, FeedTab, Transaction, User } from './types';
import { amountValid } from './machines';

// Pure derivations. Components read via useStore selectors; tests can
// exercise these without rendering.

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '−' : '';
  const v = Math.abs(cents) / 100;
  return `${sign}$${v.toFixed(2)}`;
}

export function timeAgo(ts: number, now = Date.now()): string {
  const d = Math.max(0, now - ts);
  const m = Math.floor(d / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export interface TxRowView {
  id: string;
  amountCents: number;
  note: string;
  kind: 'pay' | 'request';
  status: 'pending' | 'complete';
  createdAt: number;
  likedByMe: boolean;
  likeCount: number;
  commentCount: number;
  sender: User;
  receiver: User;
  /** "you" if either side is the current user, else first name */
  senderName: string;
  receiverName: string;
}

export function prepareTxRow(
  state: AppState,
  txId: string,
): TxRowView | undefined {
  const tx = state.transactions[txId];
  if (!tx) return undefined;
  const sender = state.users[tx.senderId];
  const receiver = state.users[tx.receiverId];
  if (!sender || !receiver) return undefined;
  const meId = state.currentUserId;
  return {
    id: tx.id,
    amountCents: tx.amountCents,
    note: tx.note,
    kind: tx.kind,
    status: tx.status,
    createdAt: tx.createdAt,
    likedByMe: tx.likedByMe,
    likeCount: tx.likeCount,
    commentCount: tx.comments.length,
    sender,
    receiver,
    senderName: sender.id === meId ? 'You' : sender.firstName,
    receiverName: receiver.id === meId ? 'you' : receiver.firstName,
  };
}

export interface FeedView {
  tab: FeedTab;
  rows: TxRowView[];
  loading: boolean;
  reachedEnd: boolean;
  lastId: string | null;
}

export function prepareFeed(
  state: AppState,
  loading: boolean,
  reachedEnd: boolean,
): FeedView {
  const tab = state.feedTab;
  const ids = state.transactionOrder[tab];
  const rows = ids
    .map((id) => prepareTxRow(state, id))
    .filter((r): r is TxRowView => r !== undefined);
  return {
    tab,
    rows,
    loading,
    reachedEnd,
    lastId: ids.length > 0 ? ids[ids.length - 1] : null,
  };
}

export function prepareContacts(state: AppState): User[] {
  const me = state.currentUserId;
  if (!me) return [];
  // "Contacts" for the demo: every other user the current user has ever
  // transacted with. Fallback to all other users if none yet.
  const contactIds = new Set<string>();
  Object.values(state.transactions).forEach((t) => {
    if (t.senderId === me) contactIds.add(t.receiverId);
    if (t.receiverId === me) contactIds.add(t.senderId);
  });
  if (contactIds.size === 0) {
    return Object.values(state.users).filter((u) => u.id !== me);
  }
  return Array.from(contactIds)
    .map((id) => state.users[id])
    .filter(Boolean);
}

export interface NewTxGate {
  canAdvance: boolean;
  blocker?: string;
}

/** Mode-keyed gate; tells `WizardNav` whether Next is enabled. */
export function prepareNewTxGate(state: AppState): NewTxGate {
  switch (state.draft.mode) {
    case 'amount':
      return amountValid(state)
        ? { canAdvance: true }
        : { canAdvance: false, blocker: 'Enter a valid amount.' };
    case 'recipient':
      return state.draft.recipientId
        ? { canAdvance: true }
        : { canAdvance: false, blocker: 'Pick a recipient.' };
    case 'review':
      return { canAdvance: true };
    default:
      return { canAdvance: false };
  }
}

/* ---------- Equality helpers for selectors ---------- */

export function shallowEqualTxRow(a?: TxRowView, b?: TxRowView): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.amountCents === b.amountCents &&
    a.note === b.note &&
    a.likedByMe === b.likedByMe &&
    a.likeCount === b.likeCount &&
    a.commentCount === b.commentCount &&
    a.status === b.status
  );
}

export function shallowEqualFeed(a: FeedView, b: FeedView): boolean {
  if (a.loading !== b.loading) return false;
  if (a.reachedEnd !== b.reachedEnd) return false;
  if (a.tab !== b.tab) return false;
  if (a.lastId !== b.lastId) return false;
  if (a.rows.length !== b.rows.length) return false;
  for (let i = 0; i < a.rows.length; i++) {
    if (!shallowEqualTxRow(a.rows[i], b.rows[i])) return false;
  }
  return true;
}

export function shallowEqualUsers(a: User[], b: User[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].id !== b[i].id || a[i].balanceCents !== b[i].balanceCents) return false;
  }
  return true;
}

export function shallowEqualTransaction(a?: Transaction, b?: Transaction): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.id === b.id &&
    a.likedByMe === b.likedByMe &&
    a.likeCount === b.likeCount &&
    a.comments.length === b.comments.length &&
    a.status === b.status
  );
}
