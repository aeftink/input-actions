import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { StoreProvider, useDispatch, useStore } from '../StoreProvider';
import { createJotaiStore, ensureJotaiLoaded } from './JotaiAdapter';
import { createReduxStore, ensureReduxToolkitLoaded } from './ReduxAdapter';
import { createSimpleStore } from './SimpleAdapter';
import { createZustandStore, ensureZustandLoaded } from './ZustandAdapter';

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
    create: async () => {
      await ensureReduxToolkitLoaded();
      return createReduxStore({ count: 0, user: { name: 'Alex' } });
    },
  },
  {
    name: 'ZustandAdapter',
    create: async () => {
      await ensureZustandLoaded();
      return createZustandStore({ count: 0, user: { name: 'Alex' } });
    },
  },
  {
    name: 'JotaiAdapter',
    create: async () => {
      await ensureJotaiLoaded();
      return createJotaiStore({ count: 0, user: { name: 'Alex' } });
    },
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
  });
}
