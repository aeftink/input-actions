import { amountValid } from './machines';
import type { AppState, FeedTab, Transaction, User } from './types';

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '−' : '';
  const v = Math.abs(cents) / 100;
  return `${sign}$${v.toFixed(2)}`;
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

export function prepareContacts(state: AppState): User[] {
  const me = state.currentUserId;
  if (!me) return [];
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

/* ---------- Equality helpers ---------- */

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

export function shallowIdArrayEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export type { FeedTab };
