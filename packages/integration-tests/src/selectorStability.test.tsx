// Selectors re-render only when the selected value changes. A write that
// changes nothing (same value, matching merge, absent remove/delete) must
// leave every reference intact so `s => s.user` doesn't re-render — on every
// adapter and the local hook.
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test } from 'vitest';
import {
  createSimpleStore,
  StoreProvider,
  useDispatch,
  useLocalActions,
  useStore,
  type Action,
} from '@input-actions/core';
import { createJotaiStoreSync } from '@input-actions/jotai';
import { createMobxStoreSync } from '@input-actions/mobx';
import { createReduxStoreSync } from '@input-actions/redux';
import { createThingStoreSync } from '@input-actions/thi-ng';
import { createZustandStoreSync } from '@input-actions/zustand';

const initialState = () => ({
  user: { name: 'a', age: 1, tags: ['t'] },
  list: ['x'],
  other: 0,
});

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => createReduxStoreSync(s)],
  ['ZustandAdapter', async (s) => createZustandStoreSync(s)],
  ['JotaiAdapter', async (s) => createJotaiStoreSync(s)],
  ['ThingAdapter', async (s) => createThingStoreSync(s)],
  ['MobxAdapter', async (s) => createMobxStoreSync(s)],
];

// Each harness renders a component selecting `s.user` and reports the
// render count, the selected reference, and a dispatch.
type Harness = { renders: () => number; selected: () => any; dispatch: (a: Action) => void };

const harnesses: Array<[string, () => Promise<Harness>]> = [
  ...stores.map(([name, create]): [string, () => Promise<Harness>] => [
    name,
    async () => {
      const store = await create(initialState());
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store}>{children}</StoreProvider>
      );
      let renders = 0;
      const { result } = renderHook(
        () => {
          renders++;
          return { user: useStore((s: any) => s.user), dispatch: useDispatch() };
        },
        { wrapper },
      );
      return {
        renders: () => renders,
        selected: () => result.current.user,
        dispatch: (a) => result.current.dispatch(a),
      };
    },
  ]),
  [
    // Local state has no selectors: the whole hook re-renders on any commit,
    // so "no re-render" here means the no-op skipped setState entirely.
    'useLocalActions',
    async () => {
      let renders = 0;
      const { result } = renderHook(() => {
        renders++;
        return useLocalActions(initialState());
      });
      return {
        renders: () => renders,
        selected: () => result.current.state.user,
        dispatch: (a) => result.current.dispatch(a),
      };
    },
  ],
];

const noOps: Array<[string, Action]> = [
  ['save the same value', ['action/save', ['user', 'name'], 'a']],
  ['merge matching keys', ['action/merge', ['user'], { name: 'a', age: 1 }]],
  ['remove an absent item', ['action/remove', ['user', 'tags'], 'zzz']],
  ['delete an absent key', ['action/delete', ['user', 'nope']]],
  ['batch of no-ops', ['action/batch', [
    ['action/save', ['other'], 0],
    ['action/save', ['user', 'age'], 1],
  ]]],
];

describe.each(harnesses)('%s — selector stability', (_name, mount) => {
  test.each(noOps)('%s: no re-render, same reference', async (_label, action) => {
    const h = await mount();
    const before = h.selected();
    const rendersBefore = h.renders();
    act(() => h.dispatch(action));
    expect(h.selected()).toBe(before);
    expect(h.renders()).toBe(rendersBefore);
  });

  test('a real change to the selected slice re-renders', async () => {
    const h = await mount();
    const before = h.selected();
    const rendersBefore = h.renders();
    act(() => h.dispatch(['action/save', ['user', 'name'], 'b']));
    expect(h.selected()).not.toBe(before);
    expect(h.selected().name).toBe('b');
    expect(h.renders()).toBeGreaterThan(rendersBefore);
  });
});

describe.each(harnesses.filter(([n]) => n !== 'useLocalActions'))(
  '%s — unrelated writes',
  (_name, mount) => {
    test('a change outside the selected slice keeps the selection and skips the render', async () => {
      const h = await mount();
      const before = h.selected();
      const rendersBefore = h.renders();
      act(() => h.dispatch(['action/save', ['other'], 1]));
      expect(h.selected()).toBe(before);
      expect(h.renders()).toBe(rendersBefore);
    });
  },
);
