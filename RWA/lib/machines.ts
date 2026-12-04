import type { StateMachineDefinition } from '@input-actions/core';
import type { AppState } from './types';

/**
 * NEW-TRANSACTION FSM — same shape as the Vite version. Multi-step
 * wizard for both pay and request. `submitting`'s onEnter fires a
 * `createTransaction` async, which is now wired to a Server Action by
 * the client-side handler.
 *
 * Auth doesn't have an FSM here — auth state lives in the session cookie
 * (server-side source of truth). The client just knows it's authenticated
 * by virtue of having reached an authenticated route.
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
      invariants: (state: AppState) =>
        amountValid(state) ? null : 'Enter a valid amount',
    },
    review: {
      allowedTransitions: ['recipient', 'submitting'],
      invariants: (state: AppState) =>
        state.draft.recipientId ? null : 'Pick a recipient',
    },
    submitting: {
      allowedTransitions: ['done', 'failed'],
      onEnter: [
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
      onEnter: [
        // After 1.5s, clear the form fields and slip back to idle. We
        // deliberately leave `completedId` set — NewTxClient's navigation
        // effect watches `mode === 'idle' && completedId !== null` to push
        // to /feed, and if we cleared completedId in the same tick, React
        // batches both updates and the effect's condition never trips.
        // The route's unmount cleanup nulls completedId on the way out.
        [
          'machine/delay',
          'draft',
          'idle',
          1500,
          [
            ['action/save', ['draft', 'recipientId'], ''],
            ['action/save', ['draft', 'amount'], ''],
            ['action/save', ['draft', 'note'], ''],
          ],
        ],
      ],
    },
    failed: {
      allowedTransitions: ['review', 'submitting'],
    },
  },
};

export function amountValid(state: AppState): boolean {
  const n = Number(state.draft.amount);
  return Number.isFinite(n) && n > 0;
}
