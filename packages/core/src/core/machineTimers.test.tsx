// Machine timers belong to the state visit that scheduled them (ADR 0025),
// they are owned by the provider (cleared on unmount), and a machine with no
// mode in state starts at its definition's initialState. Each case runs
// against local (useLocalActions) and global (StoreProvider + SimpleStore).
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useLocalActions } from '../hooks/useLocalActions.js';
import { StoreProvider, useDispatch, useStateMachine, useStore } from '../store/StoreProvider.js';
import { createSimpleStore } from '../store/adapters/SimpleAdapter.js';
import type { Action, StateMachineDefinition } from '../types.js';
import { StateMachineValidator } from './fsm.js';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const light: StateMachineDefinition = {
  name: 'light',
  initialState: 'red',
  states: {
    red: { allowedTransitions: ['green', 'off'], onExit: [['action/push', ['log'], 'exit:red']] },
    green: {
      allowedTransitions: ['yellow', 'off'],
      // Auto-advance: green -> yellow after 1s unless something else happens.
      onEnter: [['machine/delay', 'light', 'yellow', 1000, [['action/push', ['log'], 'auto']]]],
    },
    yellow: { allowedTransitions: ['red', 'off'] },
    off: { allowedTransitions: ['red', 'green'] },
  },
};

const gate: StateMachineDefinition = {
  name: 'gate',
  initialState: 'closed',
  states: {
    closed: { allowedTransitions: ['open', 'jammed'] },
    open: {
      allowedTransitions: ['closed'],
      invariants: (s) => (s.powered ? null : 'no power'),
    },
    jammed: { allowedTransitions: ['closed'] },
  },
};

type H = {
  state: () => any;
  mode: (name: string) => string | undefined;
  allowed: (name: string) => string[];
  dispatch: (a: Action) => void;
  unmount: () => void;
};

const harnesses: Array<[string, (init: any) => H]> = [
  [
    'local',
    (init) => {
      const { result, unmount } = renderHook(() => useLocalActions(init, {}, [light, gate]));
      return {
        state: () => result.current.state,
        mode: (n) => result.current.getMachine(n).currentMode,
        allowed: (n) => result.current.getMachine(n).allowedTransitions,
        dispatch: (a) => result.current.dispatch(a),
        unmount,
      };
    },
  ],
  [
    'global',
    (init) => {
      const store = createSimpleStore(init);
      const machines = [light, gate];
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store} stateMachines={machines}>{children}</StoreProvider>
      );
      const { result, unmount } = renderHook(
        () => ({
          state: useStore<any>(),
          dispatch: useDispatch(),
          light: useStateMachine('light'),
          gate: useStateMachine('gate'),
        }),
        { wrapper },
      );
      return {
        state: () => result.current.state,
        mode: (n) => (result.current as any)[n].currentMode,
        allowed: (n) => (result.current as any)[n].allowedTransitions,
        dispatch: (a) => result.current.dispatch(a),
        unmount,
      };
    },
  ],
];

const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe.each(harnesses)('%s — machine/delay is scoped to the state visit', (_n, mount) => {
  test('fires when the machine is still in the scheduling state', async () => {
    vi.useFakeTimers();
    const h = mount({ light: { mode: 'red' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'light', 'green']));
    await tick(1000);
    expect(h.mode('light')).toBe('yellow');
    expect(h.state().log).toEqual(['exit:red', 'auto']);
  });

  test('dropped when the machine leaves first — no transition, no error', async () => {
    vi.useFakeTimers();
    const h = mount({ light: { mode: 'red' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'light', 'green']));
    act(() => h.dispatch(['machine/transition', 'light', 'off']));
    await tick(1000);
    expect(h.mode('light')).toBe('off');
    expect(h.state().light.error).toBeUndefined();
    expect(h.state().log).toEqual(['exit:red']);
  });

  test('dropped after leaving and re-entering the same state; the new visit gets its own timer', async () => {
    vi.useFakeTimers();
    const h = mount({ light: { mode: 'red' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'light', 'green'])); // t=0, timer A @1000
    await tick(600);
    act(() => h.dispatch(['machine/transition', 'light', 'off']));
    act(() => h.dispatch(['machine/transition', 'light', 'green'])); // t=600, timer B @1600
    await tick(500); // t=1100: A fired and was dropped
    expect(h.mode('light')).toBe('green');
    await tick(500); // t=1600: B fires
    expect(h.mode('light')).toBe('yellow');
    expect(h.state().log).toEqual(['exit:red', 'auto']);
  });

  test('dropped when the mode is written directly with action/save', async () => {
    vi.useFakeTimers();
    const h = mount({ light: { mode: 'red' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'light', 'green']));
    act(() => h.dispatch(['action/save', ['light', 'mode'], 'off']));
    await tick(1000);
    expect(h.mode('light')).toBe('off');
    expect(h.state().light.error).toBeUndefined();
  });

  test('a delay dispatched directly applies to the current visit too', async () => {
    vi.useFakeTimers();
    const h = mount({ light: { mode: 'red' }, log: [] });
    act(() => h.dispatch(['machine/delay', 'light', 'green', 500, []]));
    act(() => h.dispatch(['machine/transition', 'light', 'off']));
    await tick(500);
    expect(h.mode('light')).toBe('off');
  });

  test('pending delay is cleared on unmount', async () => {
    vi.useFakeTimers();
    const h = mount({ light: { mode: 'red' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'light', 'green']));
    expect(vi.getTimerCount()).toBe(1);
    h.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe.each(harnesses)('%s — machine/retry timers', (_n, mount) => {
  test('backoff timer is cleared on unmount', async () => {
    vi.useFakeTimers();
    const h = mount({ gate: { mode: 'closed' }, powered: false });
    act(() => h.dispatch(['machine/retry', 'gate', 'open', 3, []]));
    expect(vi.getTimerCount()).toBe(1);
    h.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('still succeeds on a later attempt while the machine stays put', async () => {
    vi.useFakeTimers();
    const h = mount({ gate: { mode: 'closed' }, powered: false });
    act(() => h.dispatch(['machine/retry', 'gate', 'open', 3, []]));
    act(() => h.dispatch(['action/save', ['powered'], true]));
    await tick(1000);
    expect(h.mode('gate')).toBe('open');
  });

  test('chain is abandoned when the machine moves on, and the attempt count resets', async () => {
    vi.useFakeTimers();
    const h = mount({ gate: { mode: 'closed' }, powered: false });
    act(() => h.dispatch(['machine/retry', 'gate', 'open', 2, []])); // attempt 1 fails
    act(() => h.dispatch(['machine/transition', 'gate', 'jammed']));
    act(() => h.dispatch(['action/save', ['powered'], true]));
    await tick(8000);
    // The backoff did not drag the gate open from 'jammed' (not allowed
    // anyway) or write a retry error.
    expect(h.mode('gate')).toBe('jammed');
    expect(h.state().gate.error).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);

    // Back in 'closed', a fresh retry gets its full budget: attempt 1
    // fails, attempt 2 (after 1s) succeeds. A leaked count of 1 would have
    // spent the budget on the first failure.
    act(() => h.dispatch(['machine/transition', 'gate', 'closed']));
    act(() => h.dispatch(['action/save', ['powered'], false]));
    act(() => h.dispatch(['machine/retry', 'gate', 'open', 2, []]));
    act(() => h.dispatch(['action/save', ['powered'], true]));
    await tick(1000);
    expect(h.mode('gate')).toBe('open');
    expect(h.state().gate.error).toBeUndefined();
  });
});

describe.each(harnesses)('%s — initialState is the mode when state has none', (_n, mount) => {
  test('reported mode and allowed transitions come from initialState', () => {
    const h = mount({ log: [] });
    expect(h.mode('light')).toBe('red');
    expect(h.allowed('light')).toEqual(['green', 'off']);
  });

  test('first transition runs from initialState (with its onExit) and creates the slice', () => {
    const h = mount({ log: [] });
    act(() => h.dispatch(['machine/transition', 'light', 'off']));
    expect(h.state().light).toEqual({ mode: 'off' });
    expect(h.state().log).toEqual(['exit:red']);
  });

  test('a slice without a mode also falls back', () => {
    const h = mount({ light: { note: 'x' }, log: [] });
    expect(h.mode('light')).toBe('red');
    act(() => h.dispatch(['machine/transition', 'light', 'off']));
    expect(h.state().light).toEqual({ note: 'x', mode: 'off' });
  });

  test('a mode present in state wins over initialState', () => {
    const h = mount({ light: { mode: 'yellow' }, log: [] });
    expect(h.mode('light')).toBe('yellow');
    act(() => h.dispatch(['machine/transition', 'light', 'green']));
    expect(h.state().light.error).toMatch(/Invalid transition from yellow/);
  });

  test('force from the fallback mode runs its onExit', () => {
    const h = mount({ log: [] });
    act(() => h.dispatch(['machine/force', 'light', 'yellow']));
    expect(h.mode('light')).toBe('yellow');
    expect(h.state().log).toEqual(['exit:red']);
  });

  test('transition-if and sequence start from initialState', () => {
    const h = mount({ log: [] });
    act(() =>
      h.dispatch(['machine/sequence', 'light', [{ mode: 'off' }, { mode: 'red' }]]),
    );
    expect(h.mode('light')).toBe('red');
    const h2 = mount({ log: [] });
    act(() =>
      h2.dispatch(['machine/transition-if', 'light', 'off', [['action/push', ['log'], 'ok']], []]),
    );
    expect(h2.state().log).toEqual(['exit:red', 'ok']);
  });
});

describe('StateMachineValidator', () => {
  test('getMode: state mode, else initialState, else undefined for unknown machines', () => {
    const v = new StateMachineValidator([light]);
    expect(v.getMode('light', { light: { mode: 'off' } })).toBe('off');
    expect(v.getMode('light', {})).toBe('red');
    expect(v.getMode('light', undefined)).toBe('red');
    expect(v.getMode('nope', {})).toBeUndefined();
  });

  test('warns when initialState is not a declared state', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    new StateMachineValidator([
      { name: 'bad', initialState: 'idel', states: { idle: { allowedTransitions: [] } } },
    ]);
    new StateMachineValidator([light]);
    const hits = warn.mock.calls.filter((c) => c.join(' ').includes('initialState'));
    expect(hits).toHaveLength(1);
    expect(hits[0].join(' ')).toMatch(/bad.*"idel".*\[idle\]/);
  });
});
