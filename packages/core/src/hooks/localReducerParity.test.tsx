// Local dispatch now delegates sync actions to the shared `applyAction`
// reducer (ADR 0015). These tests pin that every sync action behaves the
// same through `useLocalActions` as through a StoreProvider-backed store,
// plus the local-only behaviours the rewrite had to preserve (batch
// re-entry, no-op short-circuit, reset semantics).
import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useLocalActions } from './useLocalActions.js';
import { StoreProvider, useDispatch, useStore } from '../store/StoreProvider.js';
import { createSimpleStore } from '../store/adapters/SimpleAdapter.js';
import type { Action, StateMachineDefinition } from '../types.js';

const base = () => ({
  count: 5,
  flag: false,
  tags: ['a', 'b', 'c'],
  user: { name: 'Alex', role: 'admin' },
  items: [{ qty: 1 }, { qty: 2 }],
});

const cases: Array<[string, Action[], (s: any) => void]> = [
  ['save (nested)', [['action/save', ['user', 'name'], 'Sam']], (s) => {
    expect(s.user).toEqual({ name: 'Sam', role: 'admin' });
  }],
  ['save (array index keeps array)', [['action/save', ['items', '0', 'qty'], 9]], (s) => {
    expect(Array.isArray(s.items)).toBe(true);
    expect(s.items[0].qty).toBe(9);
  }],
  ['save (auto-creates path)', [['action/save', ['new', 'deep'], 1]], (s) => {
    expect(s.new).toEqual({ deep: 1 });
  }],
  ['toggle', [['action/toggle', ['flag']]], (s) => expect(s.flag).toBe(true)],
  ['increment default', [['action/increment', ['count']]], (s) => expect(s.count).toBe(6)],
  ['increment by n', [['action/increment', ['count'], 10]], (s) => expect(s.count).toBe(15)],
  ['increment missing path starts at 0', [['action/increment', ['missing']]], (s) => expect(s.missing).toBe(1)],
  ['decrement default', [['action/decrement', ['count']]], (s) => expect(s.count).toBe(4)],
  ['decrement by n', [['action/decrement', ['count'], 3]], (s) => expect(s.count).toBe(2)],
  ['push', [['action/push', ['tags'], 'd']], (s) => expect(s.tags).toEqual(['a', 'b', 'c', 'd'])],
  ['push to missing path creates array', [['action/push', ['fresh'], 1]], (s) => expect(s.fresh).toEqual([1])],
  ['remove', [['action/remove', ['tags'], 'b']], (s) => expect(s.tags).toEqual(['a', 'c'])],
  ['delete object key', [['action/delete', ['user', 'role']]], (s) => {
    expect(s.user).toEqual({ name: 'Alex' });
    expect('role' in s.user).toBe(false);
  }],
  ['delete array index splices', [['action/delete', ['tags', '1']]], (s) => expect(s.tags).toEqual(['a', 'c'])],
  ['merge', [['action/merge', ['user'], { role: 'viewer', age: 3 }]], (s) => {
    expect(s.user).toEqual({ name: 'Alex', role: 'viewer', age: 3 });
  }],
  ['merge into missing path', [['action/merge', ['prefs'], { dark: true }]], (s) => {
    expect(s.prefs).toEqual({ dark: true });
  }],
  ['reset path', [['action/save', ['count'], 99], ['action/reset', ['count']]], (s) => {
    expect(s.count).toBe(5);
  }],
  ['batch of sync actions', [['action/batch', [
    ['action/increment', ['count']],
    ['action/push', ['tags'], 'z'],
    ['action/toggle', ['flag']],
  ]]], (s) => {
    expect(s.count).toBe(6);
    expect(s.tags).toEqual(['a', 'b', 'c', 'z']);
    expect(s.flag).toBe(true);
  }],
  ['sequential actions compose in one tick', [
    ['action/increment', ['count']],
    ['action/increment', ['count']],
    ['action/save', ['user', 'name'], 'X'],
  ], (s) => {
    expect(s.count).toBe(7);
    expect(s.user.name).toBe('X');
  }],
];

function runLocal(actions: Action[]) {
  const { result } = renderHook(() => useLocalActions(base()));
  act(() => {
    actions.forEach((a) => result.current.dispatch(a));
  });
  return result.current.state;
}

function runGlobal(actions: Action[]) {
  const store = createSimpleStore(base());
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider store={store}>{children}</StoreProvider>
  );
  const { result } = renderHook(
    () => ({ state: useStore<any>(), dispatch: useDispatch() }),
    { wrapper },
  );
  act(() => {
    actions.forEach((a) => result.current.dispatch(a));
  });
  return result.current.state;
}

describe('local dispatch — sync actions via shared reducer', () => {
  test.each(cases)('%s (local)', (_name, actions, check) => {
    check(runLocal(actions));
  });

  test.each(cases)('%s (local === global)', (_name, actions) => {
    expect(runLocal(actions)).toEqual(runGlobal(actions));
  });

  test('untouched branches keep their references (structural sharing)', () => {
    const { result } = renderHook(() => useLocalActions(base()));
    const before = result.current.state;
    act(() => {
      result.current.dispatch(['action/save', ['user', 'name'], 'Sam']);
    });
    const after = result.current.state;
    expect(after).not.toBe(before);
    expect(after.user).not.toBe(before.user);
    expect(after.tags).toBe(before.tags);
    expect(after.items).toBe(before.items);
  });

  test('full reset restores initial state and clears _async', async () => {
    const handlers = { load: async () => 1 };
    const { result } = renderHook(() => useLocalActions(base(), handlers));
    await act(async () => {
      result.current.dispatch(['action/save', ['count'], 42]);
      result.current.dispatch(['action/async', 'op', 'load']);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.getAsyncOp('op')?.status).toBe('success');
    act(() => {
      result.current.dispatch(['action/reset']);
    });
    expect(result.current.state).toEqual(base());
    expect((result.current.state as any)._async).toBeUndefined();
  });

  test('no-op actions do not re-render', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useLocalActions(base());
    });
    const start = renders;
    act(() => {
      result.current.dispatch(['action/event', 'event/preventDefault']);
      result.current.dispatch(['action/unknown' as any, ['x']]);
    });
    expect(renders).toBe(start);
  });

  test('a burst of dispatches commits once per act and reads its own writes', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useLocalActions(base());
    });
    const start = renders;
    act(() => {
      for (let i = 0; i < 10; i++) {
        result.current.dispatch(['action/increment', ['count']]);
      }
    });
    expect(result.current.state.count).toBe(15);
    expect(renders - start).toBe(1);
  });
});

describe('local dispatch — batch re-enters dispatch', () => {
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'idle',
    states: {
      idle: { allowedTransitions: ['busy'] },
      busy: { allowedTransitions: ['idle'] },
    },
  };

  test('machine and async actions nested in a batch still run', async () => {
    const handlers = { load: async () => 'data' };
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'idle' }, n: 0 } as any, handlers, [machine]),
    );
    await act(async () => {
      result.current.dispatch(['action/batch', [
        ['action/increment', ['n']],
        ['machine/transition', 'm', 'busy'],
        ['action/async', 'op', 'load'],
      ]]);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.state.n).toBe(1);
    expect(result.current.state.m.mode).toBe('busy');
    expect(result.current.getData('op')).toBe('data');
  });

  test('a transition after a sync write in the same batch sees that write', () => {
    const gated: StateMachineDefinition = {
      name: 'm',
      initialState: 'idle',
      states: {
        idle: { allowedTransitions: ['busy'] },
        busy: {
          allowedTransitions: ['idle'],
          invariants: (s) => (s.ready ? null : 'not ready'),
        },
      },
    };
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'idle' }, ready: false } as any, {}, [gated]),
    );
    act(() => {
      result.current.dispatch(['action/batch', [
        ['action/save', ['ready'], true],
        ['machine/transition', 'm', 'busy'],
      ]]);
    });
    expect(result.current.state.m.mode).toBe('busy');
    expect(result.current.state.m.error).toBeUndefined();
  });
});
