import { defineBindings, type Action } from '@input-actions/core';

// The whole UI's behaviour described as data. Components consume by id via
// `useBoundActions` and never construct action tuples inline.
//
// Mix of:
//   - flat entries (composer, search, channel select)
//   - factory entries with state-derived params (composer.send, channel
//     toggle, search.onChange)
//   - machine-rooted entry (connection.controls) — handlers vary by
//     connection.mode
export const appBindings = defineBindings({
  // --- Connection toolbar — machine-rooted (ADR 0022) ---
  // FSM lifecycle is expressed entirely in action data: the connect dispatch
  // carries `onSuccess` / `onError` that transition the machine. No effect
  // listens to the async op — the action graph closes the loop.
  'connection.controls': {
    machine: 'connection',
    modes: {
      disconnected: {
        onPrimary: [
          ['machine/transition', 'connection', 'connecting'],
          [
            'action/async',
            'connect',
            'connect',
            {
              strategy: 'prevent',
              onSuccess: [['machine/transition', 'connection', 'connected']],
              onError: [
                ['machine/transition', 'connection', 'disconnected'],
              ],
            },
          ],
        ],
      },
      connecting: {
        // No controls — the in-flight op closes the cycle.
      },
      connected: {
        onPrimary: [
          ['action/save', ['connection'], { mode: 'disconnected' }] as Action,
        ],
      },
      reconnecting: {
        onPrimary: [
          ['action/save', ['connection'], { mode: 'disconnected' }] as Action,
        ],
      },
    },
    default: {},
  },

  // --- Composer (draft) — flat ---
  'composer.draft': {
    onChange: [
      ['action/save', ['composer', 'draft'], 'event/target.value'],
      // Side-effect: debounced typing emit. The opId is constant per channel
      // so debounce coalesces rapid keystrokes; the actual handler doesn't
      // exist here — the action is harmless if it's not wired. We model it
      // as a save to `lastTypingAt` so the rest of the app can react.
      ['action/save', ['composer', 'lastTypingAt'], 'event/timestamp'],
    ],
  },

  // --- Composer (send) — factory; reads draft + connection.mode at click time ---
  'composer.send': {
    onClick: (p: {
      channelId: string;
      draft: string;
      connected: boolean;
    }) => {
      const trimmed = p.draft.trim();
      if (!trimmed) return [];
      if (p.connected) {
        return [
          // Strategy: queue. Sends drain one at a time so server-confirmed
          // messages append in dispatch order.
          [
            'action/async-queue',
            'send-message',
            'sendMessage',
            p.channelId,
            trimmed,
          ],
          ['action/save', ['composer', 'draft'], ''],
        ];
      }
      // Offline: push to outbox; the FSM's onEnter('connected') will flush.
      return [
        [
          'action/push',
          ['outbox'],
          {
            tempId: `t-${Date.now()}`,
            channelId: p.channelId,
            text: trimmed,
            enqueuedAt: Date.now(),
          },
        ],
        ['action/save', ['composer', 'draft'], ''],
      ];
    },
  },

  // --- Channel list ---
  'channel.select': {
    onClick: (p: { id: string }) => [
      ['action/save', ['activeChannelId'], p.id],
      // Cancel any in-flight search when switching channels — strategy:
      // cancel. The new channel's search starts fresh.
      ['action/async-cancel', 'search', 'searchMessages', ''],
      ['action/save', ['search', 'query'], ''],
      // Lazy history load (strategy: allow — duplicate calls are harmless).
      ['action/async', 'history', 'loadHistory', { strategy: 'allow' }, p.id],
    ],
  },

  // --- Search ---
  'search.input': {
    onChange: [
      ['action/save', ['search', 'query'], 'event/target.value'],
      // 200ms debounce + cancel-on-new-call. Older queries are aborted via
      // their AbortSignal; newer ones replace them. See ADR 0004.
      [
        'action/async-debounce',
        'search',
        'searchMessages',
        200,
        'event/target.value',
      ],
    ],
  },

  // --- "New channel" modal toggle ---
  'channel.new': {
    onClick: [['action/save', ['ui', 'newChannelOpen'], true]],
  },
  'channel.new.close': {
    onClick: [['action/save', ['ui', 'newChannelOpen'], false]],
  },
});

export type AppBindings = typeof appBindings;
