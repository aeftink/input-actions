import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useLocalActions } from '../hooks/useLocalActions.js';
import type { StateMachineDefinition } from '../types.js';
import { StateMachineValidator } from './fsm.js';

afterEach(() => {
  vi.useRealTimers();
});

/* ---------- machine/transition-if ---------- */

describe('machine/transition-if', () => {
  const machine: StateMachineDefinition = {
    name: 'light',
    initialState: 'red',
    states: {
      red: { allowedTransitions: ['green'] },
      green: { allowedTransitions: ['yellow'] },
      yellow: { allowedTransitions: ['red'] },
    },
  };

  test('valid target: changes mode and fires successActions', () => {
    const { result } = renderHook(() =>
      useLocalActions(
        { light: { mode: 'red' }, success: false, fallback: false },
        {},
        [machine],
      ),
    );

    act(() => {
      result.current.dispatch([
        'machine/transition-if',
        'light',
        'green',
        [['action/save', ['success'], true]],
        [['action/save', ['fallback'], true]],
      ]);
    });

    expect(result.current.state.light.mode).toBe('green');
    expect(result.current.state.success).toBe(true);
    expect(result.current.state.fallback).toBe(false);
  });

  test('invalid target: leaves mode, fires only fallbackActions', () => {
    const { result } = renderHook(() =>
      useLocalActions(
        { light: { mode: 'red' }, success: false, fallback: false },
        {},
        [machine],
      ),
    );

    act(() => {
      result.current.dispatch([
        'machine/transition-if',
        'light',
        'yellow', // red -> yellow is not allowed
        [['action/save', ['success'], true]],
        [['action/save', ['fallback'], true]],
      ]);
    });

    expect(result.current.state.light.mode).toBe('red');
    expect(result.current.state.success).toBe(false);
    expect(result.current.state.fallback).toBe(true);
  });
});

/* ---------- machine/force ---------- */

describe('machine/force', () => {
  test('bypasses validation; transitions a normally-invalid pair', () => {
    const machine: StateMachineDefinition = {
      name: 'light',
      initialState: 'red',
      states: {
        red: { allowedTransitions: ['green'] }, // red -> yellow NOT allowed
        green: { allowedTransitions: ['yellow'] },
        yellow: { allowedTransitions: ['red'] },
      },
    };
    const { result } = renderHook(() =>
      useLocalActions(
        { light: { mode: 'red' }, sideRan: false },
        {},
        [machine],
      ),
    );

    act(() => {
      result.current.dispatch([
        'machine/force',
        'light',
        'yellow',
        ['action/save', ['sideRan'], true],
      ]);
    });

    expect(result.current.state.light.mode).toBe('yellow');
    expect(result.current.state.sideRan).toBe(true);
  });
});

/* ---------- machine/sequence ---------- */

describe('machine/sequence', () => {
  const machine: StateMachineDefinition = {
    name: 'light',
    initialState: 'red',
    states: {
      red: { allowedTransitions: ['green'] },
      green: { allowedTransitions: ['yellow'] },
      yellow: { allowedTransitions: ['red'] },
    },
  };

  test('all valid: applies each step in order, runs step actions', () => {
    const { result } = renderHook(() =>
      useLocalActions(
        { light: { mode: 'red' }, log: [] as string[] },
        {},
        [machine],
      ),
    );

    act(() => {
      result.current.dispatch([
        'machine/sequence',
        'light',
        [
          { mode: 'green', actions: [['action/push', ['log'], 'g']] },
          { mode: 'yellow', actions: [['action/push', ['log'], 'y']] },
          { mode: 'red', actions: [['action/push', ['log'], 'r']] },
        ],
      ]);
    });

    expect(result.current.state.light.mode).toBe('red');
    expect(result.current.state.log).toEqual(['g', 'y', 'r']);
  });

  test('invalid mid-sequence: aborts before any state changes, writes error', () => {
    const { result } = renderHook(() =>
      useLocalActions(
        { light: { mode: 'red' }, log: [] as string[] },
        {},
        [machine],
      ),
    );

    act(() => {
      result.current.dispatch([
        'machine/sequence',
        'light',
        [
          { mode: 'green', actions: [['action/push', ['log'], 'g']] },
          // green -> red is not allowed (only green -> yellow)
          { mode: 'red', actions: [['action/push', ['log'], 'r']] },
        ],
      ]);
    });

    // No step ran — the sequence is pre-validated and aborted on the bad step.
    expect(result.current.state.light.mode).toBe('red');
    expect(result.current.state.log).toEqual([]);
    expect((result.current.state.light as any).error).toMatch(
      /Sequence failed at step 2/,
    );
  });
});

/* ---------- machine/retry ---------- */

describe('machine/retry', () => {
  // Door machine: unlocking requires `hasKey` to be true. The invariant lets
  // us drive the retry path — the first attempt fails because hasKey starts
  // false, then we flip it externally and let the backoff timer fire.
  const door: StateMachineDefinition = {
    name: 'door',
    initialState: 'locked',
    states: {
      locked: { allowedTransitions: ['unlocked'] },
      unlocked: {
        allowedTransitions: ['locked'],
        invariants: (state) =>
          state.hasKey ? null : 'Key required to unlock',
      },
    },
  };

  test('succeeds after state changes to satisfy the invariant', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useLocalActions(
        { door: { mode: 'locked' }, hasKey: false },
        {},
        [door],
      ),
    );

    act(() => {
      result.current.dispatch([
        'machine/retry',
        'door',
        'unlocked',
        3,
        [['action/save', ['unlockedAt'], 'now']],
      ]);
    });

    // First attempt failed synchronously — mode unchanged.
    expect(result.current.state.door.mode).toBe('locked');

    // Change state so the invariant passes on next retry attempt.
    act(() => {
      result.current.dispatch(['action/save', ['hasKey'], true]);
    });

    // Advance past the first backoff (2^0 * 1000ms = 1s).
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });

    expect(result.current.state.door.mode).toBe('unlocked');
    expect((result.current.state as any).unlockedAt).toBe('now');
  });

  test('exceeds maxRetries: writes error, leaves mode', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useLocalActions(
        { door: { mode: 'locked' }, hasKey: false }, // never flipped
        {},
        [door],
      ),
    );

    act(() => {
      result.current.dispatch(['machine/retry', 'door', 'unlocked', 2, []]);
    });

    // Backoff schedule for maxRetries=2: 2^0=1s then 2^1=2s, then attempt 3
    // bails with the limit-exceeded error. Advance well past the total.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    expect(result.current.state.door.mode).toBe('locked');
    expect((result.current.state.door as any).error).toMatch(
      /Retry limit exceeded after 2 attempts/,
    );
  });
});

/* ---------- machine/delay ---------- */

describe('machine/delay', () => {
  test('scheduled transition fires after the delay', async () => {
    vi.useFakeTimers();
    const machine: StateMachineDefinition = {
      name: 'light',
      initialState: 'red',
      states: {
        red: { allowedTransitions: ['green'] },
        green: { allowedTransitions: ['yellow'] },
        yellow: { allowedTransitions: ['red'] },
      },
    };
    const { result } = renderHook(() =>
      useLocalActions({ light: { mode: 'red' } }, {}, [machine]),
    );

    act(() => {
      result.current.dispatch([
        'machine/delay',
        'light',
        'green',
        500,
        [['action/save', ['delayRan'], true]],
      ]);
    });

    // Nothing yet.
    expect(result.current.state.light.mode).toBe('red');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(550);
    });

    expect(result.current.state.light.mode).toBe('green');
    expect((result.current.state as any).delayRan).toBe(true);
  });
});

/* ---------- Layer B: composition — order + notification machines ---------- */

describe('composition: order checkout with nested machine transitions', () => {
  // Two machines sharing one store. The `order` machine drives the checkout
  // flow; entering `confirmed` clears the cart AND transitions the second
  // `notification` machine to success — i.e. an onEnter side effect contains
  // a machine action that recurses through the executor.
  const order: StateMachineDefinition = {
    name: 'order',
    initialState: 'cart',
    states: {
      cart: { allowedTransitions: ['reviewing'] },
      reviewing: {
        allowedTransitions: ['cart', 'payment'],
        // transition-if to reviewing branches on this invariant — empty cart
        // takes the fallback path.
        invariants: (state) =>
          state.cart.items.length > 0 ? null : 'Cart is empty',
      },
      payment: { allowedTransitions: ['processing', 'reviewing'] },
      processing: {
        allowedTransitions: ['confirmed', 'payment'],
        // Demonstrates that invariants block transitions even inside a
        // pre-validated sequence.
        invariants: (state) =>
          state.payment?.token ? null : 'Payment token required',
      },
      confirmed: {
        allowedTransitions: ['archived'],
        onEnter: [
          ['action/save', ['cart', 'items'], []],
          ['machine/transition', 'notification', 'success'],
        ],
      },
      archived: { allowedTransitions: [] },
    },
  };

  const notification: StateMachineDefinition = {
    name: 'notification',
    initialState: 'hidden',
    states: {
      hidden: { allowedTransitions: ['success', 'error'] },
      success: { allowedTransitions: ['hidden'] },
      error: { allowedTransitions: ['hidden'] },
    },
  };

  const initialState = () => ({
    order: { mode: 'cart' },
    notification: { mode: 'hidden' },
    cart: { items: [] as Array<{ id: string; name: string }> },
    payment: { token: null as string | null },
    ui: { screen: 'cart', warning: '' as string },
  });

  test('full lifecycle: branch on empty cart, sequence through checkout, nested notification, delayed archive', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useLocalActions(initialState(), {}, [order, notification]),
    );

    // 1. Empty cart: transition-if takes the fallback path.
    act(() => {
      result.current.dispatch([
        'machine/transition-if',
        'order',
        'reviewing',
        [['action/save', ['ui', 'screen'], 'review']],
        [['action/save', ['ui', 'warning'], 'Cart is empty']],
      ]);
    });
    expect(result.current.state.order.mode).toBe('cart');
    expect(result.current.state.ui.screen).toBe('cart');
    expect(result.current.state.ui.warning).toBe('Cart is empty');

    // 2. Add an item, retry the same transition — now succeeds. The two
    // dispatches are in separate `act()` blocks because machine validation
    // reads state synchronously via stateRef, which only re-syncs after a
    // React commit — same-tick dispatches would still see the empty cart.
    act(() => {
      result.current.dispatch([
        'action/push',
        ['cart', 'items'],
        { id: 'p1', name: 'Widget' },
      ]);
    });
    act(() => {
      result.current.dispatch([
        'machine/transition-if',
        'order',
        'reviewing',
        [['action/save', ['ui', 'screen'], 'review']],
        [['action/save', ['ui', 'warning'], 'Cart is empty']],
      ]);
    });
    expect(result.current.state.order.mode).toBe('reviewing');
    expect(result.current.state.ui.screen).toBe('review');

    // 3. Try to sequence to confirmed without a payment token — invariant on
    // `processing` blocks during pre-validation; no state changes.
    act(() => {
      result.current.dispatch([
        'machine/sequence',
        'order',
        [{ mode: 'payment' }, { mode: 'processing' }, { mode: 'confirmed' }],
      ]);
    });
    expect(result.current.state.order.mode).toBe('reviewing');
    expect((result.current.state.order as any).error).toMatch(
      /Sequence failed/,
    );

    // 4. Set payment token; re-run the sequence — now passes pre-validation
    // and applies in order. Final mode is `confirmed`, which fires the
    // nested `machine/transition` on the notification machine.
    act(() => {
      result.current.dispatch(['action/save', ['payment', 'token'], 'tok_123']);
    });
    act(() => {
      result.current.dispatch([
        'machine/sequence',
        'order',
        [{ mode: 'payment' }, { mode: 'processing' }, { mode: 'confirmed' }],
      ]);
    });
    expect(result.current.state.order.mode).toBe('confirmed');
    // onEnter ran: cart cleared, notification machine transitioned via nested action.
    expect(result.current.state.cart.items).toEqual([]);
    expect(result.current.state.notification.mode).toBe('success');

    // 5. Schedule a delayed archive transition.
    act(() => {
      result.current.dispatch([
        'machine/delay',
        'order',
        'archived',
        1000,
        [['action/save', ['ui', 'screen'], 'archived']],
      ]);
    });
    expect(result.current.state.order.mode).toBe('confirmed');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });

    expect(result.current.state.order.mode).toBe('archived');
    expect(result.current.state.ui.screen).toBe('archived');
  });
});

/* ---------- nested machine context propagation (regression for 0010) ---------- */

describe('nested machine actions in side effects', () => {
  // The fix in decision 0010 ensured that when a sideEffect itself is a
  // machine action, the full MachineExecutionContext is forwarded — not just
  // `{ fsmValidator, getCurrentState }`. Without the fix, retryTracker is
  // undefined inside the nested retry, the counter never increments, and the
  // retry loops forever instead of bailing with `Retry limit exceeded`.
  test('machine/retry inside an onEnter respects the retry tracker', async () => {
    vi.useFakeTimers();
    const trigger: StateMachineDefinition = {
      name: 'trigger',
      initialState: 'idle',
      states: {
        idle: {
          allowedTransitions: ['armed'],
        },
        armed: {
          allowedTransitions: [],
          onEnter: [['machine/retry', 'target', 'ready', 1, []]],
        },
      },
    };

    const target: StateMachineDefinition = {
      name: 'target',
      initialState: 'waiting',
      states: {
        waiting: { allowedTransitions: ['ready'] },
        ready: {
          allowedTransitions: [],
          // Always-failing invariant — guarantees retries exhaust.
          invariants: () => 'never ready',
        },
      },
    };

    const { result } = renderHook(() =>
      useLocalActions(
        { trigger: { mode: 'idle' }, target: { mode: 'waiting' } },
        {},
        [trigger, target],
      ),
    );

    // Transition trigger -> armed. onEnter fires machine/retry on `target`.
    // First attempt fails synchronously (invariant), schedules a retry in 1s.
    act(() => {
      result.current.dispatch(['machine/transition', 'trigger', 'armed']);
    });
    expect(result.current.state.trigger.mode).toBe('armed');
    expect(result.current.state.target.mode).toBe('waiting');

    // Advance past the 1s backoff. With maxRetries=1, the second attempt
    // sees counter >= max and writes the limit-exceeded error. Without the
    // recursion-context fix, retryTracker is undefined, the counter never
    // increments, and this assertion would never become true.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });

    expect((result.current.state.target as any).error).toMatch(
      /Retry limit exceeded after 1 attempts/,
    );
  });
});

/* ---------- target-state invariants ---------- */

describe('target-state invariants', () => {
  test('failing invariant blocks the transition and writes an error', () => {
    const machine: StateMachineDefinition = {
      name: 'order',
      initialState: 'cart',
      states: {
        cart: { allowedTransitions: ['checkout'] },
        checkout: {
          allowedTransitions: ['cart'],
          invariants: (state) =>
            state.items.length === 0 ? 'Cart is empty' : null,
        },
      },
    };
    const { result } = renderHook(() =>
      useLocalActions(
        { order: { mode: 'cart' }, items: [] as string[] },
        {},
        [machine],
      ),
    );

    act(() => {
      result.current.dispatch(['machine/transition', 'order', 'checkout']);
    });

    expect(result.current.state.order.mode).toBe('cart');
    expect((result.current.state.order as any).error).toMatch(
      /State invariant violation: Cart is empty/,
    );
  });
});

/* ---------- lifecycle hooks on force / retry ---------- */

describe('lifecycle hooks fire on force and retry', () => {
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'a',
    states: {
      a: {
        allowedTransitions: ['b'],
        onExit: [['action/save', ['exitedA'], true]],
      },
      b: {
        allowedTransitions: ['a'],
        onEnter: [['action/save', ['enteredB'], true]],
        invariants: (state) => (state.ready ? null : 'not ready'),
      },
      c: {
        allowedTransitions: [],
        onEnter: [['action/save', ['enteredC'], true]],
      },
    },
  };

  test('machine/force runs onExit(from) + onEnter(to) despite bypassing validation', () => {
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'a' } } as any, {}, [machine]),
    );
    act(() => {
      // a -> c is not in allowedTransitions.
      result.current.dispatch(['machine/force', 'm', 'c']);
    });
    expect(result.current.state.m.mode).toBe('c');
    expect(result.current.state.exitedA).toBe(true);
    expect(result.current.state.enteredC).toBe(true);
  });

  test('machine/force to an unknown state is rejected and writes an error', () => {
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'a' } } as any, {}, [machine]),
    );
    act(() => {
      result.current.dispatch(['machine/force', 'm', 'nope']);
    });
    expect(result.current.state.m.mode).toBe('a');
    expect(result.current.state.m.error).toMatch(/Invalid target state: nope/);
  });

  test('machine/retry runs onExit/onEnter on the successful attempt', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'a' }, ready: false } as any, {}, [machine]),
    );
    act(() => {
      result.current.dispatch(['machine/retry', 'm', 'b', 3, []]);
    });
    expect(result.current.state.m.mode).toBe('a');

    act(() => {
      result.current.dispatch(['action/save', ['ready'], true]);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });

    expect(result.current.state.m.mode).toBe('b');
    expect(result.current.state.exitedA).toBe(true);
    expect(result.current.state.enteredB).toBe(true);
  });
});

describe('StateMachineValidator.getTransitionHooks', () => {
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'a',
    states: {
      a: { allowedTransitions: [], onExit: [['action/save', ['x'], 1]] },
      b: { allowedTransitions: [], onEnter: [['action/save', ['y'], 2]] },
      c: { allowedTransitions: [] },
    },
  };
  const v = new StateMachineValidator([machine]);

  test('returns onExit(from) then onEnter(to), ignoring allowedTransitions', () => {
    expect(v.getTransitionHooks('m', 'a', 'b')).toEqual([
      ['action/save', ['x'], 1],
      ['action/save', ['y'], 2],
    ]);
  });
  test('empty array when neither state has hooks', () => {
    expect(v.getTransitionHooks('m', 'c', 'c')).toEqual([]);
  });
  test('unknown or undefined from-mode contributes no onExit', () => {
    expect(v.getTransitionHooks('m', 'ghost', 'b')).toEqual([['action/save', ['y'], 2]]);
    expect(v.getTransitionHooks('m', undefined, 'b')).toEqual([['action/save', ['y'], 2]]);
  });
  test('null for an unknown target or unknown machine', () => {
    expect(v.getTransitionHooks('m', 'a', 'nope')).toBeNull();
    expect(v.getTransitionHooks('other', 'a', 'b')).toBeNull();
  });
});

describe('local: machine error cleared by the next successful transition', () => {
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'a',
    states: {
      a: { allowedTransitions: ['b'] },
      b: {
        allowedTransitions: ['a'],
        invariants: (s) => (s.ready ? null : 'not ready'),
      },
    },
  };

  test('reject -> succeed: error removed; getMachine reports it, then clears', () => {
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'a' }, ready: false } as any, {}, [machine]),
    );
    act(() => {
      result.current.dispatch(['machine/transition', 'm', 'b']);
    });
    expect(result.current.getMachine('m').error).toMatch(/not ready/);

    act(() => {
      result.current.executeActions([
        ['action/save', ['ready'], true],
        ['machine/transition', 'm', 'b'],
      ]);
    });
    expect(result.current.state.m).toEqual({ mode: 'b' });
    expect(result.current.getMachine('m').error).toBeUndefined();
  });

  test('force clears a stale error locally too', () => {
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'a', error: 'stale' } } as any, {}, [machine]),
    );
    act(() => {
      result.current.dispatch(['machine/force', 'm', 'b']);
    });
    expect(result.current.state.m).toEqual({ mode: 'b' });
  });
});
