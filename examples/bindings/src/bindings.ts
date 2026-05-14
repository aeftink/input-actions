import { defineBindings } from '@input-actions/core';

// All UI behaviour for the bindings-side column lives here, keyed by id.
// Components reference these by name only — no closure over dispatch, no
// inline action tuples in JSX. Static bindings are plain action lists;
// per-instance and state-dependent bindings use a factory that receives
// params from the call site.
export const appBindings = defineBindings({
  'composer.draft': {
    // Static: the event placeholder picks up the input value at dispatch time.
    onChange: [['action/save', ['draft'], 'event/target.value']],
  },
  'composer.submit': {
    // Factory: needs `draft` from current state to build the new todo. The
    // factory runs at click time, so `Date.now()` produces a fresh id.
    onClick: (p: { draft: string }) => {
      const id = String(Date.now());
      return [
        ['action/save', ['todos', id], { id, text: p.draft, done: false }],
        ['action/save', ['draft'], ''],
      ];
    },
  },
  'todo-item': {
    // Per-instance handlers. Each todo's component passes its own `id`.
    onToggle: (p: { id: string }) => [
      ['action/toggle', ['todos', p.id, 'done']],
    ],
    onDelete: (p: { id: string }) => [
      // Save undefined → setValueAtPath drops the slot; the prepare function
      // filters out absent entries at render time.
      ['action/save', ['todos', p.id], undefined],
    ],
  },

  // Phase 2: machine-rooted entry. The handler set returned by
  // `useBoundActions('wizard.controls')` changes shape across modes —
  // `editing` exposes onPrimary+onCancel, `reviewing` swaps to onPrimary
  // (with different action), `submitted` exposes onReset only.
  'wizard.controls': {
    machine: 'wizard',
    modes: {
      editing: {
        onPrimary: [['machine/transition', 'wizard', 'reviewing']],
        onCancel: [['action/reset']],
      },
      reviewing: {
        onPrimary: [['machine/transition', 'wizard', 'submitted']],
        onBack: [['machine/transition', 'wizard', 'editing']],
      },
      submitted: {
        onReset: [['action/reset']],
      },
    },
  },
});

export type AppBindings = typeof appBindings;
