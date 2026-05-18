'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  addBank,
  createTransaction,
  getBanksForUser,
  getTransaction,
  pageFeed,
  postComment,
  removeBank,
  searchTransactions,
  toggleLike,
} from '@/lib/server/backend';
import { clearSession } from '@/lib/server/session';
import { readSession } from '@/lib/server/session';
import type { FeedTab } from '@/lib/types';

const FEED_PAGE_SIZE = 5;

async function requireSession() {
  const user = await readSession();
  if (!user) throw new Error('Not authenticated');
  return user;
}

/* ---------- Mutations + reads called by client handlers ---------- */

export async function fetchFeedAction(tab: FeedTab, beforeId: string | null) {
  const user = await requireSession();
  return pageFeed(user.id, tab, beforeId, FEED_PAGE_SIZE);
}

export async function fetchTransactionAction(txId: string) {
  await requireSession();
  return getTransaction(txId);
}

export async function searchTransactionsAction(query: string) {
  const user = await requireSession();
  return searchTransactions(user.id, query);
}

export async function toggleLikeAction(txId: string) {
  await requireSession();
  return toggleLike(txId);
}

export async function postCommentAction(txId: string, text: string) {
  const user = await requireSession();
  return postComment(txId, user.id, text);
}

export async function createTransactionAction(args: {
  kind: 'pay' | 'request';
  amountCents: number;
  recipientId: string;
  note: string;
  applyBonus: boolean;
}) {
  const user = await requireSession();
  return createTransaction({ currentUserId: user.id, ...args });
}

export async function fetchBanksAction() {
  const user = await requireSession();
  return getBanksForUser(user.id);
}

export async function addBankAction(args: {
  bankName: string;
  account: string;
  routing: string;
}) {
  const user = await requireSession();
  return addBank({ userId: user.id, ...args });
}

export async function removeBankAction(id: string) {
  await requireSession();
  return removeBank(id);
}

/* ---------- Demo: simulated incoming activity ---------- */

/**
 * Generates one fake transaction between random users (sometimes
 * involving the current user as recipient) and returns it. The client
 * poll loop calls this on a setInterval; the client then dispatches the
 * result into its store + emits a notification when the recipient is
 * the current user.
 *
 * Replaces the Vite version's `setInterval`-driven ticker that lived
 * inside the mock backend module. The server is now authoritative for
 * "what activity happened"; the client just observes.
 */
export async function simulateActivityAction() {
  const user = await requireSession();
  const sample = pageFeed(user.id, 'public', null, 50);
  const otherIds = sample.users.map((u) => u.id).filter((id) => id !== user.id);
  if (otherIds.length === 0) return null;

  const senderId = otherIds[Math.floor(Math.random() * otherIds.length)];
  const remaining = otherIds.filter((id) => id !== senderId);
  const receiverId =
    Math.random() < 0.3
      ? user.id
      : remaining[Math.floor(Math.random() * Math.max(1, remaining.length))] ?? senderId;

  const amountCents = Math.round((1 + Math.random() * 49) * 100);
  const NOTES = ['Pizza', 'Coffee', 'Concert', 'Movie', 'Birthday', 'Rent share', 'Groceries'];

  const result = await createTransaction({
    currentUserId: senderId,
    kind: 'pay',
    amountCents,
    recipientId: receiverId,
    note: NOTES[Math.floor(Math.random() * NOTES.length)],
    applyBonus: false,
  });
  if ('error' in result) return null;
  return result;
}

/* ---------- Session ---------- */

export async function logoutAction() {
  await clearSession();
  revalidatePath('/', 'layout');
  redirect('/login');
}
