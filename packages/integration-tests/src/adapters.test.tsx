import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test } from 'vitest';
// Integration test: imports each scoped adapter package and runs the same
// useStore contract against all five. Lives in its own workspace package
// to break the test-only dependency cycle that would otherwise exist if
// core devDeps on the adapters (and adapters peerDep on core).
import {
  createSimpleStore,
  StoreProvider,
  useDispatch,
  useStore,
} from '@input-actions/core';
import { createJotaiStoreSync } from '@input-actions/jotai';
import { createMobxStoreSync } from '@input-actions/mobx';
import { createReduxStoreSync } from '@input-actions/redux';
import { createThingStoreSync } from '@input-actions/thi-ng';
import { createZustandStoreSync } from '@input-actions/zustand';

// Parametrized: run the same `useStore` / `useSyncExternalStore` integration
// assertions against every adapter. The Zustand getSnapshot-stability bug
// would have failed `getState returns the same reference when nothing has
// changed` AND `useStore renders without infinite loop` — having this test
// would have caught it.
const adapters = [
  {
    name: 'SimpleAdapter',
    create: async () =>
      createSimpleStore<{ count: number; user: { name: string } }>({
        count: 0,
        user: { name: 'Alex' },
      }),
  },
  {
    name: 'ReduxAdapter',
    create: async () => createReduxStoreSync({ count: 0, user: { name: 'Alex' } }),
  },
  {
    name: 'ZustandAdapter',
    create: async () => createZustandStoreSync({ count: 0, user: { name: 'Alex' } }),
  },
  {
    name: 'JotaiAdapter',
    create: async () => createJotaiStoreSync({ count: 0, user: { name: 'Alex' } }),
  },
  {
    name: 'ThingAdapter',
    create: async () => createThingStoreSync({ count: 0, user: { name: 'Alex' } }),
  },
  {
    name: 'MobxAdapter',
    create: async () => createMobxStoreSync({ count: 0, user: { name: 'Alex' } }),
  },
] as const;

for (const { name, create } of adapters) {
  describe(`${name} — useStore / useSyncExternalStore integration`, () => {
    test('getState returns the same reference when nothing has changed', async () => {
      const store = await create();
      const a = store.getState();
      const b = store.getState();
      // useSyncExternalStore polls getState and treats reference inequality as
      // "store changed." An unstable reference here triggers an infinite
      // render loop in any consumer using useStore.
      expect(a).toBe(b);
    });

    test('useStore renders without infinite loop and reflects initial state', async () => {
      const store = await create();
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store}>{children}</StoreProvider>
      );
      const { result } = renderHook(() => useStore<any>(), { wrapper });
      expect(result.current.count).toBe(0);
      expect(result.current.user.name).toBe('Alex');
    });

    test('useStore reflects state changes after dispatch', async () => {
      const store = await create();
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store}>{children}</StoreProvider>
      );
      const { result } = renderHook(
        () => ({ state: useStore<any>(), dispatch: useDispatch() }),
        { wrapper },
      );

      act(() => {
        result.current.dispatch(['action/save', ['count'], 42]);
      });
      expect(result.current.state.count).toBe(42);

      act(() => {
        result.current.dispatch(['action/increment', ['count'], 8]);
      });
      expect(result.current.state.count).toBe(50);
    });

    test('action/save on nested path updates without clobbering siblings', async () => {
      const store = await create();
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store}>{children}</StoreProvider>
      );
      const { result } = renderHook(
        () => ({ state: useStore<any>(), dispatch: useDispatch() }),
        { wrapper },
      );

      act(() => {
        result.current.dispatch(['action/save', ['user', 'name'], 'Bob']);
      });
      expect(result.current.state.user.name).toBe('Bob');
      // Sibling preserved.
      expect(result.current.state.count).toBe(0);
    });

    test('getState returns a new reference after a dispatch changes state', async () => {
      const store = await create();
      const before = store.getState();
      store.dispatch(['action/save', ['count'], 1]);
      const after = store.getState();
      expect(after).not.toBe(before);
      expect(after.count).toBe(1);
    });

    test('action/delete removes an object key (not the same as saving undefined)', async () => {
      const store = await create();
      // Stage two keys under `users`, then delete one. Save+undefined would
      // leave the key with value `undefined`; delete removes it outright.
      store.dispatch(['action/save', ['users', 'a'], { name: 'Alice' }]);
      store.dispatch(['action/save', ['users', 'b'], { name: 'Bob' }]);
      expect(Object.keys(store.getState().users)).toEqual(
        expect.arrayContaining(['a', 'b']),
      );

      store.dispatch(['action/delete', ['users', 'a']]);
      const after = store.getState();
      expect('a' in after.users).toBe(false);
      expect(after.users.b).toEqual({ name: 'Bob' });
    });

    // Top-level keys are the ones a store's own update can get wrong: a
    // shallow merge (Zustand's default `set`) would keep them.
    test('action/delete removes a top-level key', async () => {
      const store = await create();
      store.dispatch(['action/save', ['draft'], { text: 'hi' }]);
      store.dispatch(['action/delete', ['draft']]);
      expect('draft' in store.getState()).toBe(false);
      expect(store.getState().count).toBe(0);
    });

    test('action/reset with no path drops keys added after creation', async () => {
      const store = await create();
      store.dispatch(['action/save', ['count'], 5]);
      store.dispatch(['action/save', ['draft'], { text: 'hi' }]);
      store.dispatch(['action/reset']);
      expect(store.getState()).toEqual({ count: 0, user: { name: 'Alex' } });
    });

    test('action/delete on a numeric array index splices instead of leaving a hole', async () => {
      const store = await create();
      store.dispatch(['action/save', ['tags'], ['x', 'y', 'z']]);
      store.dispatch(['action/delete', ['tags', '1']]);
      expect(store.getState().tags).toEqual(['x', 'z']);
    });

    test('action/delete on a missing path is a no-op', async () => {
      const store = await create();
      const before = store.getState();
      store.dispatch(['action/delete', ['nope', 'gone']]);
      // Either the same reference or value-equal — the contract is "no state change."
      expect(store.getState()).toEqual(before);
    });
  });
}

/* ---------- ThingAdapter: History extension (undo/redo) ---------- */

describe('ThingAdapter — history extension', () => {
  test('undo / redo: walk back through dispatched actions and forward again', async () => {
    const store = createThingStoreSync<{ count: number }>(
      { count: 0 },
      { history: true },
    );

    expect(store.canUndo()).toBe(false);
    expect(store.canRedo()).toBe(false);

    store.dispatch(['action/save', ['count'], 1]);
    store.dispatch(['action/save', ['count'], 2]);
    store.dispatch(['action/save', ['count'], 3]);

    expect(store.getState().count).toBe(3);
    expect(store.canUndo()).toBe(true);

    store.undo();
    expect(store.getState().count).toBe(2);
    store.undo();
    expect(store.getState().count).toBe(1);

    expect(store.canRedo()).toBe(true);

    store.redo();
    expect(store.getState().count).toBe(2);
    store.redo();
    expect(store.getState().count).toBe(3);

    expect(store.canRedo()).toBe(false);
  });

  test('undo / redo notify subscribers via the underlying atom watch', async () => {
    const store = createThingStoreSync<{ count: number }>(
      { count: 0 },
      { history: true },
    );

    const seen: number[] = [];
    const unsubscribe = store.subscribe((s) => seen.push(s.count));

    store.dispatch(['action/save', ['count'], 1]);
    store.dispatch(['action/save', ['count'], 2]);
    store.undo();
    store.redo();

    // Each transition fires a subscription. Exact count is timing-dependent
    // (some adapters batch); assert the sequence we care about appears.
    expect(seen).toContain(1);
    expect(seen).toContain(2);
    // Undo back to 1, redo forward to 2 — both observed.
    const ones = seen.filter((v) => v === 1).length;
    const twos = seen.filter((v) => v === 2).length;
    expect(ones).toBeGreaterThanOrEqual(2);
    expect(twos).toBeGreaterThanOrEqual(2);

    unsubscribe();
  });

  test('without history option: undo/redo are no-ops, canUndo/canRedo are false', async () => {
    const store = createThingStoreSync<{ count: number }>({ count: 0 });

    store.dispatch(['action/save', ['count'], 1]);
    expect(store.canUndo()).toBe(false);
    expect(store.undo()).toBeUndefined();
    expect(store.getState().count).toBe(1);
  });

  test('clearHistory: drops the undo stack', async () => {
    const store = createThingStoreSync<{ count: number }>(
      { count: 0 },
      { history: true },
    );

    store.dispatch(['action/save', ['count'], 1]);
    store.dispatch(['action/save', ['count'], 2]);
    expect(store.canUndo()).toBe(true);

    store.clearHistory();
    expect(store.canUndo()).toBe(false);
    expect(store.getState().count).toBe(2); // current state preserved
  });
});
