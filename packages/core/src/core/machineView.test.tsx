import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useLocalActions } from '../hooks/useLocalActions.js';
import { StoreProvider, useDispatch, useMachines, useStateMachine } from '../store/StoreProvider.js';
import { createSimpleStore } from '../store/adapters/SimpleAdapter.js';
import type { StateMachineDefinition } from '../types.js';
import { Logger } from '../utils/logger.js';

// `b` is guarded by an invariant on state outside the machine's slice, which
// useStateMachine doesn't subscribe to.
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
const other: StateMachineDefinition = {
  name: 'n',
  initialState: 'x',
  states: { x: { allowedTransitions: ['y'] }, y: { allowedTransitions: ['x'] } },
};

const wrap =
  (store: ReturnType<typeof createSimpleStore>, machines: StateMachineDefinition[]) =>
  ({ children }: { children: React.ReactNode }) => (
    <StoreProvider store={store} stateMachines={machines}>
      {children}
    </StoreProvider>
  );

afterEach(() => vi.restoreAllMocks());

describe('MachineView — global and local agree', () => {
  test('same view for the same state', () => {
    const store = createSimpleStore<any>({ ready: false });
    const global = renderHook(() => useStateMachine('m'), { wrapper: wrap(store, [machine]) });
    const local = renderHook(() => useLocalActions<any>({ ready: false }, {}, [machine]));
    const g = global.result.current;
    const l = local.result.current.getMachine('m');
    expect(g.currentMode).toBe('a');
    expect(l.currentMode).toBe('a');
    expect(g.allowedTransitions).toEqual(l.allowedTransitions);
    expect(g.validateTransition('b')).toEqual(l.validateTransition('b'));
  });

  test('no machines configured: same rejection and a one-time warning from both', () => {
    const handler = vi.fn();
    const config = { ...Logger.getGlobalConfig() };
    Logger.setGlobalConfig({ customHandler: handler });
    try {
      const store = createSimpleStore<any>({});
      const global = renderHook(() => useStateMachine('none'), { wrapper: wrap(store, []) });
      const local = renderHook(() => useLocalActions<any>({}));
      global.rerender();
      const l = local.result.current.getMachine('none');
      local.result.current.getMachine('none');
      expect(global.result.current.validateTransition('x')).toEqual(l.validateTransition('x'));
      expect(l.validateTransition('x').error).toBe('No state machines configured');
      expect(l.canTransitionTo('x')).toBe(false);
      const warnings = handler.mock.calls.map((c) => c[1] as string);
      expect(warnings.filter((m) => m.includes('useStateMachine(none)'))).toHaveLength(1);
      expect(warnings.filter((m) => m.includes('getMachine(none)'))).toHaveLength(1);
    } finally {
      Logger.setGlobalConfig(config);
    }
  });
});

describe('MachineView — methods check the latest state', () => {
  test('global: an invariant on unsubscribed state is seen without a re-render', () => {
    const store = createSimpleStore<any>({ ready: false });
    let renders = 0;
    const { result } = renderHook(
      () => {
        renders++;
        return useStateMachine('m');
      },
      { wrapper: wrap(store, [machine]) },
    );
    expect(result.current.canTransitionTo('b')).toBe(false);
    act(() => store.dispatch(['action/save', ['ready'], true]));
    expect(renders).toBe(1);
    expect(result.current.canTransitionTo('b')).toBe(true);
  });

  test('global: a handler holding an old view checks from the current mode', () => {
    const store = createSimpleStore<any>({ ready: true });
    const { result } = renderHook(
      () => ({ m: useStateMachine('m'), dispatch: useDispatch() }),
      { wrapper: wrap(store, [machine]) },
    );
    const stale = result.current.m; // rendered in "a"
    act(() => result.current.dispatch(['machine/transition', 'm', 'b']));
    // b -> a is allowed; a -> a is not. The old view must ask about b.
    expect(stale.canTransitionTo('a')).toBe(true);
    expect(stale.currentMode).toBe('a');
    expect(result.current.m.currentMode).toBe('b');
  });

  test('local: same, through the hook’s latest state', () => {
    const { result } = renderHook(() => useLocalActions<any>({ ready: true }, {}, [machine]));
    const stale = result.current.getMachine('m');
    act(() => result.current.dispatch(['machine/transition', 'm', 'b']));
    expect(stale.canTransitionTo('a')).toBe(true);
    expect(result.current.getMachine('m').currentMode).toBe('b');
  });
});

describe('useMachines', () => {
  test('getMachine works in a loop and matches useStateMachine', () => {
    const store = createSimpleStore<any>({ ready: false });
    const { result } = renderHook(
      () => ({
        all: useMachines(),
        one: useStateMachine('n'),
      }),
      { wrapper: wrap(store, [machine, other]) },
    );
    const modes = ['m', 'n'].map((name) => result.current.all.getMachine(name).currentMode);
    expect(modes).toEqual(['a', 'x']);
    expect(result.current.all.getMachine('n').allowedTransitions).toEqual(
      result.current.one.allowedTransitions,
    );
  });

  test('re-renders on any machine’s change, not on unrelated state', () => {
    const store = createSimpleStore<any>({ ready: false, unrelated: 0 });
    let renders = 0;
    const { result } = renderHook(
      () => {
        renders++;
        return { ...useMachines(), dispatch: useDispatch() };
      },
      { wrapper: wrap(store, [machine, other]) },
    );
    act(() => store.dispatch(['action/save', ['unrelated'], 1]));
    expect(renders).toBe(1);
    act(() => result.current.dispatch(['machine/transition', 'n', 'y']));
    expect(renders).toBe(2);
    expect(result.current.getMachine('n').currentMode).toBe('y');
  });
});
