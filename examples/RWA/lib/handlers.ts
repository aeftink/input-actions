import type { Action, AsyncHandlers, Store } from '@input-actions/core';
import {
  addBankAction,
  createTransactionAction,
  fetchBanksAction,
  fetchFeedAction,
  fetchTransactionAction,
  postCommentAction,
  removeBankAction,
  searchTransactionsAction,
  toggleLikeAction,
} from '@/app/(authenticated)/actions';
import type {
  AppState,
  FeedTab,
  Notification,
  NotificationKind,
} from './types';

const TOAST_MS = 5000;

export function notification(kind: NotificationKind, text: string): Notification {
  return {
    id: `n-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    kind,
    text,
    createdAt: Date.now(),
    expiresAt: Date.now() + TOAST_MS,
  };
}

/**
 * Async handler factory for the client SimpleStore. Every handler that
 * talks to the "backend" goes through a Server Action — there is no
 * client-side mock backend in this SSR build. Handlers close over the
 * store so they can dispatch follow-ups (push fetched records into
 * keyed maps, push notifications, etc.).
 */
export function createAsyncHandlers(store: Store<AppState>): AsyncHandlers {
  const getState = () => store.getState();
  const dispatch = (a: Action) => store.dispatch(a);

  return {
    /* ---------- FEED ---------- */

    fetchFeed: async (
      tab: FeedTab,
      beforeId: string | null,
      _opts: { signal: AbortSignal },
    ) => {
      const result = await fetchFeedAction(tab, beforeId);
      // Merge user records.
      for (const u of result.users) {
        dispatch(['action/save', ['users', u.id], u]);
      }
      // Merge transaction records.
      for (const t of result.transactions) {
        dispatch(['action/save', ['transactions', t.id], t]);
      }
      const state = getState();
      const existing = state.transactionOrder[tab];
      const nextOrder = beforeId
        ? [...existing, ...result.ids]
        : result.ids;
      dispatch(['action/save', ['transactionOrder', tab], nextOrder]);
      return result;
    },

    fetchTransaction: async (
      txId: string,
      _opts: { signal: AbortSignal },
    ) => {
      const tx = await fetchTransactionAction(txId);
      if (tx) dispatch(['action/save', ['transactions', tx.id], tx]);
      return tx;
    },

    searchTransactions: async (
      query: string,
      opts: { signal: AbortSignal },
    ) => {
      const result = await searchTransactionsAction(query);
      if (opts.signal.aborted) throw new Error('aborted');
      for (const u of result.users) {
        dispatch(['action/save', ['users', u.id], u]);
      }
      for (const t of result.transactions) {
        dispatch(['action/save', ['transactions', t.id], t]);
      }
      dispatch(['action/save', ['search', 'results'], result.ids]);
      return result.ids;
    },

    /* ---------- LIKES (optimistic, revert on error) ---------- */

    likeTransaction: async (txId: string, _opts: { signal: AbortSignal }) => {
      const before = getState().transactions[txId];
      try {
        const result = await toggleLikeAction(txId);
        if ('error' in result) throw new Error(result.error);
        // Reconcile authoritative server count.
        dispatch(['action/save', ['transactions', txId], result]);
        return result;
      } catch (e) {
        if (before) {
          dispatch(['action/save', ['transactions', txId, 'likedByMe'], before.likedByMe]);
          dispatch(['action/save', ['transactions', txId, 'likeCount'], before.likeCount]);
        }
        throw e;
      }
    },

    /* ---------- COMMENTS ---------- */

    addComment: async (
      txId: string,
      _opts: { signal: AbortSignal },
    ) => {
      const text = getState().commentDraft.trim();
      if (!text) return;
      const result = await postCommentAction(txId, text);
      if ('error' in result) {
        dispatch([
          'action/push',
          ['notifications'],
          notification('error', result.error),
        ]);
        throw new Error(result.error);
      }
      dispatch(['action/save', ['transactions', txId], result.transaction]);
      dispatch(['action/save', ['commentDraft'], '']);
      return result.comment;
    },

    /* ---------- CREATE TRANSACTION ---------- */

    createTransaction: async (_opts: { signal: AbortSignal }) => {
      const state = getState();
      const uid = state.currentUserId;
      if (!uid) throw new Error('not authenticated');
      const applyBonus =
        state.draft.kind === 'pay' &&
        state.offer.expiresAt !== null &&
        state.offer.expiresAt > Date.now();

      const result = await createTransactionAction({
        kind: state.draft.kind,
        amountCents: Math.round(Number(state.draft.amount) * 100),
        recipientId: state.draft.recipientId,
        note: state.draft.note,
        applyBonus,
      });

      if ('error' in result) {
        dispatch([
          'action/push',
          ['notifications'],
          notification('error', result.error),
        ]);
        throw new Error(result.error);
      }

      // Server returns the canonical post-write records.
      dispatch(['action/save', ['transactions', result.transaction.id], result.transaction]);
      dispatch(['action/save', ['users', result.user.id], result.user]);
      dispatch(['action/save', ['users', result.recipient.id], result.recipient]);
      dispatch([
        'action/save',
        ['transactionOrder', 'personal'],
        [result.transaction.id, ...state.transactionOrder.personal],
      ]);
      dispatch(['action/save', ['draft', 'completedId'], result.transaction.id]);
      dispatch(['action/save', ['draft', 'bonusApplied'], result.bonusApplied]);

      if (result.bonusApplied) {
        // The server cleared the bonus on its side; reflect that locally.
        dispatch(['action/save', ['offer', 'expiresAt'], null]);
      }

      const amount = `$${(result.transaction.amountCents / 100).toFixed(2)}`;
      const recipName = `${result.recipient.firstName} ${result.recipient.lastName}`;
      const text =
        state.draft.kind === 'pay'
          ? `Sent ${amount} to ${recipName}${result.bonusApplied ? ' · +$1 bank bonus' : ''}`
          : `Requested ${amount} from ${recipName}`;
      dispatch([
        'action/push',
        ['notifications'],
        notification('success', text),
      ]);

      return result.transaction;
    },

    /* ---------- BANKS ---------- */

    fetchBanks: async (_opts: { signal: AbortSignal }) => {
      const banks = await fetchBanksAction();
      for (const b of banks) {
        dispatch(['action/save', ['bankAccounts', b.id], b]);
      }
      return banks;
    },

    addBank: async (_opts: { signal: AbortSignal }) => {
      const form = getState().bankForm;
      const result = await addBankAction({
        bankName: form.bankName,
        account: form.account,
        routing: form.routing,
      });
      if ('error' in result) {
        dispatch([
          'action/push',
          ['notifications'],
          notification('error', result.error),
        ]);
        throw new Error(result.error);
      }
      dispatch(['action/save', ['bankAccounts', result.id], result]);
      dispatch([
        'action/save',
        ['bankForm'],
        { bankName: '', account: '', routing: '' },
      ]);
      return result;
    },

    deleteBank: async (id: string, _opts: { signal: AbortSignal }) => {
      const result = await removeBankAction(id);
      if ('error' in result) throw new Error(result.error);
      dispatch(['action/delete', ['bankAccounts', id]]);
    },
  };
}
