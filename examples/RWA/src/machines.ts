import type { StateMachineDefinition } from '@input-actions/core';
import type { AppState } from './types';

/**
 * AUTH FSM
 *
 *   unauthenticated ─ submit ─▶ signing-in ─ ok  ─▶ authenticated
 *                                   │
 *                                   error ─▶ unauthenticated
 *                                            (error written to auth.error)
 *
 *   authenticated ─ logout ─▶ signing-out ─▶ unauthenticated
 *
 * The library validates every transition and writes `state.auth.mode`.
 * onEnter on `signing-in` fires the login async; onSuccess transitions to
 * `authenticated`, onError back to `unauthenticated`. No useEffect listens
 * to the async — the action graph closes the loop.
 */
export const authMachine: StateMachineDefinition = {
  name: 'auth',
  initialState: 'unauthenticated',
  states: {
    unauthenticated: {
      allowedTransitions: ['signing-in', 'signing-up'],
    },
    'signing-in': {
      allowedTransitions: ['authenticated', 'unauthenticated'],
      onEnter: [
        // `action/async` (not the shorthand) is the form that accepts
        // options. onSuccess / onError carry machine transitions that
        // close the auth lifecycle without any useEffect reactor.
        [
          'action/async',
          'auth',
          'login',
          {
            strategy: 'prevent',
            onSuccess: [['machine/transition', 'auth', 'authenticated']],
            onError: [['machine/transition', 'auth', 'unauthenticated']],
          },
        ],
      ],
    },
    'signing-up': {
      allowedTransitions: ['authenticated', 'unauthenticated'],
      onEnter: [
        [
          'action/async',
          'auth',
          'signup',
          {
            strategy: 'prevent',
            onSuccess: [['machine/transition', 'auth', 'authenticated']],
            onError: [['machine/transition', 'auth', 'unauthenticated']],
          },
        ],
      ],
    },
    authenticated: {
      allowedTransitions: ['signing-out'],
      onEnter: [
        ['action/save', ['loginForm', 'password'], ''],
        ['action/save', ['auth', 'error'], undefined],
        ['action/save', ['view'], 'feed'],
        // Post-auth feed load. Keeping it in onEnter (rather than inside
        // the login handler) routes it through the executor — handler-
        // internal async dispatches go directly to the adapter, which
        // doesn't know how to interpret them.
        [
          'action/async',
          'feed-personal',
          'fetchFeed',
          { strategy: 'prevent' },
          'personal',
          null,
        ],
        // Kick off a fresh 10-minute "Send Bonus" promo on every login.
        // Routes through an async handler so `Date.now()` is read at
        // dispatch time (static action arrays bake their values at
        // module load).
        ['action/async', 'start-offer', 'startOffer', { strategy: 'allow' }],
      ],
    },
    'signing-out': {
      allowedTransitions: ['unauthenticated'],
      onEnter: [
        ['action/save', ['currentUserId'], null],
        ['action/save', ['view'], 'auth'],
        ['action/save', ['transactionOrder'], { public: [], contacts: [], personal: [] }],
        ['action/save', ['offer', 'expiresAt'], null],
        ['machine/transition', 'auth', 'unauthenticated'],
      ],
    },
  },
};

/**
 * NEW-TRANSACTION FSM
 *
 *   idle ──→ amount ──→ recipient ──→ review ──→ submitting ──→ done
 *    ↑          ↑           ↑          ↑              │
 *    └──────────┴───────────┴──────────┘              │
 *                  (back)                        on success → done
 *                                                on error   → failed → review | submitting
 *
 * `idle` is the resting state; opening the new-transaction view transitions
 * to `amount` (or `recipient` if the kind needs that first — for simplicity
 * we always start at amount).
 *
 * Invariants gate each forward transition on the previous step's data
 * being complete (see notes in machine.ts in the checkout example for
 * placement rules — invariants belong on the *target*, encoding what the
 * *previous* step had to satisfy).
 */
export const newTxMachine: StateMachineDefinition = {
  name: 'draft',
  initialState: 'idle',
  states: {
    idle: {
      allowedTransitions: ['amount'],
    },
    amount: {
      allowedTransitions: ['idle', 'recipient'],
    },
    recipient: {
      allowedTransitions: ['amount', 'review'],
      // Gate from amount: must have a positive amount.
      invariants: (state: AppState) =>
        amountValid(state) ? null : 'Enter a valid amount',
    },
    review: {
      allowedTransitions: ['recipient', 'submitting'],
      // Gate from recipient: must have picked one.
      invariants: (state: AppState) =>
        state.draft.recipientId ? null : 'Pick a recipient',
    },
    submitting: {
      allowedTransitions: ['done', 'failed'],
      onEnter: [
        // Use `action/async` (not the shorthand) so the options object is
        // recognised as concurrency options + lifecycle hooks rather than
        // a user argument to the handler.
        [
          'action/async',
          'create-tx',
          'createTransaction',
          {
            strategy: 'prevent',
            onSuccess: [['machine/transition', 'draft', 'done']],
            onError: [['machine/transition', 'draft', 'failed']],
          },
        ],
      ],
    },
    done: {
      allowedTransitions: ['idle'],
      // Auto-return to the feed after 1.5s using machine/delay. The action
      // resets the draft so the next "New" opens fresh.
      onEnter: [
        [
          'machine/delay',
          'draft',
          'idle',
          1500,
          [
            ['action/save', ['view'], 'feed'],
            ['action/save', ['draft', 'recipientId'], ''],
            ['action/save', ['draft', 'amount'], ''],
            ['action/save', ['draft', 'note'], ''],
            ['action/save', ['draft', 'completedId'], null],
          ],
        ],
      ],
    },
    failed: {
      allowedTransitions: ['review', 'submitting'],
    },
  },
};

/* ---------- Validators reused by invariants and the UI ---------- */

export function amountValid(state: AppState): boolean {
  const n = Number(state.draft.amount);
  return Number.isFinite(n) && n > 0;
}
