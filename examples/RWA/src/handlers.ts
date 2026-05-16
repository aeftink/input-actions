import type { Action, AsyncHandlers, Store } from '@input-actions/core';
import * as backend from './mockBackend';
import type { AppState, Notification, NotificationKind } from './types';

const FEED_PAGE_SIZE = 5;
const TOAST_MS = 5000;

/** Build a notification object with a fresh id + expiry stamp. The per-
 *  notification setTimeout lives in `<Notification>`, not here. */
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
 * Async handlers factory. Closes over the store so handlers can dispatch
 * follow-up actions internally (writing fetched records into the keyed
 * `transactions` map, updating balances, etc.).
 */
export function createAsyncHandlers(store: Store<AppState>): AsyncHandlers {
  const getState = () => store.getState();
  const dispatch = (a: Action) => store.dispatch(a);

  return {
    /**
     * START OFFER — fired from `authenticated.onEnter` to kick off a fresh
     * 10-minute "Send Bonus" promotion on every login.
     *
     * Lives in a handler (rather than as a static action tuple on the
     * machine) because `Date.now() + 10 * 60 * 1000` must be evaluated at
     * dispatch time, not at module load. Static action arrays bake their
     * values in when the module loads; a factory binding or an async
     * handler are the two places we can read the wall clock at the moment
     * of use.
     */
    startOffer: async (_opts: { signal: AbortSignal }) => {
      const expiresAt = Date.now() + 10 * 60 * 1000;
      dispatch(['action/save', ['offer', 'expiresAt'], expiresAt]);
      return expiresAt;
    },

    /**
     * AUTH — fired from `signing-in` state's onEnter.
     *
     * Side effects sync-only: writing the current user. The post-auth
     * feed load is on `authenticated.onEnter` instead — dispatching async
     * from inside a handler hits the adapter's raw `dispatch`, which
     * doesn't know what to do with async tuples. Keeping cascade effects
     * declarative on the FSM ensures they route through the executor.
     */
    login: async (_opts: { signal: AbortSignal }) => {
      const state = getState();
      try {
        const user = await backend.login(
          state.loginForm.username,
          state.loginForm.password,
        );
        dispatch(['action/save', ['currentUserId'], user.id]);
        dispatch(['action/save', ['users', user.id], user]);
        return user;
      } catch (e: any) {
        dispatch(['action/save', ['auth', 'error'], e.message || 'Sign-in failed']);
        throw e;
      }
    },

    signup: async (_opts: { signal: AbortSignal }) => {
      const state = getState();
      try {
        const user = await backend.signup(
          state.signupForm.username,
          state.signupForm.password,
          state.signupForm.firstName,
          state.signupForm.lastName,
        );
        dispatch(['action/save', ['currentUserId'], user.id]);
        dispatch(['action/save', ['users', user.id], user]);
        return user;
      } catch (e: any) {
        dispatch(['action/save', ['auth', 'error'], e.message]);
        throw e;
      }
    },

    /**
     * FETCH FEED — paged. Replaces the order list on the first page,
     * appends on subsequent pages. The transaction records merge into
     * `state.transactions` so updates (likes, comments) touch one record.
     */
    fetchFeed: async (
      tab: 'public' | 'contacts' | 'personal',
      beforeId: string | null,
      _opts: { signal: AbortSignal },
    ) => {
      const state = getState();
      const uid = state.currentUserId;
      if (!uid) return { ids: [], reachedEnd: true };
      const result = await backend.fetchFeed(uid, tab, beforeId, FEED_PAGE_SIZE);

      // First page: replace. Subsequent pages: append.
      const existing = state.transactionOrder[tab];
      const nextOrder = beforeId
        ? [...existing, ...result.ids]
        : result.ids;

      dispatch(['action/save', ['transactionOrder', tab], nextOrder]);
      return result;
    },

    /** TRANSACTION DETAIL — refresh from backend. */
    fetchTransaction: async (
      txId: string,
      _opts: { signal: AbortSignal },
    ) => {
      const tx = await backend.fetchTransaction(txId);
      dispatch(['action/save', ['transactions', tx.id], tx]);
      return tx;
    },

    /**
     * LIKE — optimistic. The toggle happens at the call site (visible as
     * action data); the handler hits the backend and reverts on error.
     * Handler reverts via the snapshot it takes before the await.
     */
    likeTransaction: async (
      txId: string,
      _opts: { signal: AbortSignal },
    ) => {
      const before = getState().transactions[txId];
      try {
        await backend.likeTransaction(txId);
      } catch (e) {
        // Revert. The call site applied the optimistic toggle; we undo it.
        dispatch(['action/save', ['transactions', txId, 'likedByMe'], before.likedByMe]);
        dispatch(['action/save', ['transactions', txId, 'likeCount'], before.likeCount]);
        throw e;
      }
    },

    /** COMMENT — append to the transaction's comments array on success. */
    addComment: async (
      txId: string,
      _opts: { signal: AbortSignal },
    ) => {
      const state = getState();
      const uid = state.currentUserId;
      const text = state.commentDraft.trim();
      if (!uid || !text) return;
      const comment = await backend.addComment(txId, uid, text);
      const tx = getState().transactions[txId];
      dispatch(['action/save', ['transactions', txId, 'comments'], [...tx.comments, comment]]);
      dispatch(['action/save', ['commentDraft'], '']);
      return comment;
    },

    /**
     * CREATE TRANSACTION — fired from `submitting` state's onEnter.
     * Reads the draft slice; on success writes the transaction into the
     * keyed map and the personal feed order, and stamps the resulting id.
     */
    createTransaction: async (_opts: { signal: AbortSignal }) => {
      const state = getState();
      const uid = state.currentUserId;
      if (!uid) throw new Error('not authenticated');

      // Capture the offer status at the moment of submission. The handler
      // reads `offer.expiresAt` (a stable timestamp in the store) and
      // checks against the current wall clock — no timer state involved.
      const bonusEligible =
        state.draft.kind === 'pay' &&
        state.offer.expiresAt !== null &&
        state.offer.expiresAt > Date.now();

      try {
        const tx = await backend.createTransaction({
          senderId: state.draft.kind === 'pay' ? uid : state.draft.recipientId,
          receiverId: state.draft.kind === 'pay' ? state.draft.recipientId : uid,
          amountCents: Math.round(Number(state.draft.amount) * 100),
          note: state.draft.note,
          kind: state.draft.kind,
        });

        // Reflect server-side balance changes locally.
        if (state.draft.kind === 'pay') {
          dispatch(['action/decrement', ['users', uid, 'balanceCents'], tx.amountCents]);
          dispatch(['action/increment', ['users', state.draft.recipientId, 'balanceCents'], tx.amountCents]);
        }

        // Bank-promo bonus: receiver gets +$1 from the bank when the offer
        // is active at submit time. Single one-shot — claim and clear.
        if (bonusEligible) {
          dispatch(['action/increment', ['users', state.draft.recipientId, 'balanceCents'], 100]);
          dispatch(['action/save', ['offer', 'expiresAt'], null]);
          dispatch(['action/save', ['draft', 'bonusApplied'], true]);
        } else {
          dispatch(['action/save', ['draft', 'bonusApplied'], false]);
        }

        dispatch(['action/save', ['transactions', tx.id], tx]);
        dispatch([
          'action/save',
          ['transactionOrder', 'personal'],
          [tx.id, ...state.transactionOrder.personal],
        ]);
        dispatch(['action/save', ['draft', 'completedId'], tx.id]);
        dispatch(['action/save', ['draft', 'error'], undefined]);

        // Success toast. Each notification carries its own `expiresAt`
        // timestamp — its <Notification> component will hold a setTimeout
        // for that duration and dismiss itself.
        const recipient = getState().users[state.draft.recipientId];
        const recipName = recipient
          ? `${recipient.firstName} ${recipient.lastName}`
          : 'recipient';
        const amount = `$${(tx.amountCents / 100).toFixed(2)}`;
        const text = state.draft.kind === 'pay'
          ? `Sent ${amount} to ${recipName}${bonusEligible ? ' · +$1 bank bonus' : ''}`
          : `Requested ${amount} from ${recipName}`;
        dispatch([
          'action/push',
          ['notifications'],
          notification('success', text),
        ]);

        return tx;
      } catch (e: any) {
        dispatch([
          'action/push',
          ['notifications'],
          notification('error', e.message || 'Transaction failed'),
        ]);
        throw e;
      }
    },

    /**
     * SEARCH TRANSACTIONS — debounced (200 ms) at the dispatch site.
     * Filters loaded transactions against the query. The `signal` is
     * honoured so an in-flight search whose debounce window was
     * superseded by another keystroke discards its result.
     */
    searchTransactions: async (
      query: string,
      opts: { signal: AbortSignal },
    ): Promise<string[]> => {
      // Brief delay simulates a backend round-trip; gives the abort
      // signal a chance to fire if another keystroke arrives.
      await new Promise((r) => setTimeout(r, 80));
      if (opts.signal.aborted) throw new Error('aborted');
      const state = getState();
      const q = query.trim().toLowerCase();
      if (!q) {
        dispatch(['action/save', ['search', 'results'], []]);
        return [];
      }
      const ids: string[] = [];
      for (const tx of Object.values(state.transactions)) {
        const sender = state.users[tx.senderId];
        const receiver = state.users[tx.receiverId];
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
        if (hay.includes(q)) ids.push(tx.id);
      }
      ids.sort(
        (a, b) =>
          (state.transactions[b]?.createdAt ?? 0) -
          (state.transactions[a]?.createdAt ?? 0),
      );
      dispatch(['action/save', ['search', 'results'], ids]);
      return ids;
    },

    /** BANKS — list / add / delete. */
    fetchBanks: async (_opts: { signal: AbortSignal }) => {
      const uid = getState().currentUserId;
      if (!uid) return [];
      const banks = await backend.fetchBanks(uid);
      // Merge into the keyed map; preserve other users' banks if any.
      for (const b of banks) {
        dispatch(['action/save', ['bankAccounts', b.id], b]);
      }
      return banks;
    },

    addBank: async (_opts: { signal: AbortSignal }) => {
      const state = getState();
      const uid = state.currentUserId;
      if (!uid) throw new Error('not authenticated');
      const bank = await backend.addBank({
        userId: uid,
        bankName: state.bankForm.bankName,
        account: state.bankForm.account,
        routing: state.bankForm.routing,
      });
      dispatch(['action/save', ['bankAccounts', bank.id], bank]);
      dispatch(['action/save', ['bankForm'], { bankName: '', account: '', routing: '' }]);
      return bank;
    },

    deleteBank: async (
      id: string,
      _opts: { signal: AbortSignal },
    ) => {
      await backend.deleteBank(id);
      dispatch(['action/save', ['bankAccounts', id], undefined]);
    },
  };
}
