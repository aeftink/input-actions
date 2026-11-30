// Inline provider props (`stateMachines={[m]}`, `asyncHandlers={{...}}`, or
// omitted ones whose `= {}` default is fresh) must not rebuild the dispatch
// chain and every bound handler on each render (#12).
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { useLocalActions } from './hooks/useLocalActions.js';
import {
  StoreProvider,
  useBoundActions,
  useDispatch,
  useExecuteActions,
} from './store/StoreProvider.js';
import { createSimpleStore } from './store/adapters/SimpleAdapter.js';
import type { AsyncHandlers, StateMachineDefinition } from './types.js';

const m: StateMachineDefinition = {
  name: 'm',
  initialState: 'a',
  states: { a: { allowedTransitions: ['b'] }, b: { allowedTransitions: ['a'] } },
};
const load: AsyncHandlers['x'] = async () => 1;

describe('StoreProvider with inline props', () => {
  test('dispatch, execute and bound handlers survive a provider re-render', () => {
    const store = createSimpleStore({ n: 0 });
    const bindings = { inc: { onClick: [['action/increment', ['n']]] as any } };
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <StoreProvider
        store={store}
        stateMachines={[m]}
        asyncHandlers={{ load }}
        bindings={{ ...bindings }}
      >
        {children}
      </StoreProvider>
    );
    const { result, rerender } = renderHook(
      () => ({
        dispatch: useDispatch(),
        execute: useExecuteActions(),
        inc: (useBoundActions as any)('inc'),
      }),
      { wrapper },
    );
    const first = result.current;
    rerender();
    expect(result.current.dispatch).toBe(first.dispatch);
    expect(result.current.execute).toBe(first.execute);
    expect(result.current.inc.onClick).toBe(first.inc.onClick);
  });

  test('omitted props are stable too', () => {
    const store = createSimpleStore({ n: 0 });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <StoreProvider store={store}>{children}</StoreProvider>
    );
    const { result, rerender } = renderHook(() => useExecuteActions(), { wrapper });
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  test('a changed machine list still takes effect', () => {
    const store = createSimpleStore({ m: { mode: 'a' } });
    const other: StateMachineDefinition = { ...m, states: { ...m.states } };
    let machines = [m];
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <StoreProvider store={store} stateMachines={machines}>{children}</StoreProvider>
    );
    const { result, rerender } = renderHook(() => useExecuteActions(), { wrapper });
    const first = result.current;
    machines = [other];
    rerender();
    expect(result.current).not.toBe(first);
  });
});

describe('useLocalActions with inline arguments', () => {
  test('dispatch, executeActions and bound handlers survive a re-render', () => {
    const bindings = { inc: { onClick: [['action/increment', ['n']]] as any } };
    const { result, rerender } = renderHook(() => {
      const local = useLocalActions({ n: 0 }, { load }, [m], { ...bindings });
      return { ...local, inc: local.getBoundActions('inc') };
    });
    const first = result.current;
    rerender();
    expect(result.current.dispatch).toBe(first.dispatch);
    expect(result.current.executeActions).toBe(first.executeActions);
    expect(result.current.inc.onClick).toBe(first.inc.onClick);
    act(() => result.current.inc.onClick());
    expect(result.current.state.n).toBe(1);
  });
});

describe('machine/sequence projection of action/reset', () => {
  // Local: reset projects to the hook's initial state. Global: the store
  // doesn't expose one, so a projected reset leaves the value as it is.
  const gate: StateMachineDefinition = {
    name: 'gate',
    initialState: 'idle',
    states: {
      idle: { allowedTransitions: ['armed'] },
      armed: { allowedTransitions: ['go'] },
      go: {
        allowedTransitions: [],
        invariants: (s) => (s.flag === 'init' ? null : 'flag must be reset'),
      },
    },
  };
  const steps = [
    { mode: 'armed', actions: [['action/reset', ['flag']]] as any },
    { mode: 'go' },
  ];

  test('local: a reset in an earlier step is seen by a later invariant', () => {
    const { result } = renderHook(() =>
      useLocalActions({ gate: { mode: 'idle' }, flag: 'init' }, {}, [gate]),
    );
    act(() => result.current.dispatch(['action/save', ['flag'], 'dirty']));
    act(() => result.current.dispatch(['machine/sequence', 'gate', steps]));
    expect(result.current.state.gate.mode).toBe('go');
    expect(result.current.state.flag).toBe('init');
  });

  test('global: a projected reset is a no-op, so the sequence is refused', () => {
    const store = createSimpleStore({ gate: { mode: 'idle' }, flag: 'init' });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <StoreProvider store={store} stateMachines={[gate]}>{children}</StoreProvider>
    );
    const { result } = renderHook(() => useDispatch(), { wrapper });
    act(() => result.current(['action/save', ['flag'], 'dirty']));
    act(() => result.current(['machine/sequence', 'gate', steps]));
    expect((store.getState() as any).gate.mode).toBe('idle');
    expect((store.getState() as any).gate.error).toMatch(/flag must be reset/);
  });
});
