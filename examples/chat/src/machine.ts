import type { StateMachineDefinition } from '@input-actions/core';

// Connection FSM. Transitions:
//   disconnected → connecting → { connected | disconnected (error) }
//   connected    → disconnected (manual) | reconnecting (drop)
//   reconnecting → connected | disconnected
//
// onEnter for `connected` flushes the outbox via a batched dispatch that
// loops the pending messages into queued sends. The action/batch lets the
// FSM declare the flush as data; the handler that drains it is in
// `handlers.ts`.
export const connectionMachine: StateMachineDefinition = {
  name: 'connection',
  initialState: 'disconnected',
  states: {
    disconnected: {
      allowedTransitions: ['connecting'],
    },
    connecting: {
      allowedTransitions: ['connected', 'disconnected'],
    },
    connected: {
      allowedTransitions: ['disconnected', 'reconnecting'],
      // Drain anything queued while we were offline. Handler reads outbox
      // and dispatches queued sends per message.
      onEnter: [
        ['action/async', 'flush-outbox', 'flushOutbox', { strategy: 'allow' }],
      ],
    },
    reconnecting: {
      allowedTransitions: ['connected', 'disconnected'],
    },
  },
};
