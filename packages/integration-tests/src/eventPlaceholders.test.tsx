// Event placeholders (`event/target.value`, ...) resolve at dispatch time
// wherever they sit — including inside `action/batch` members — on every
// adapter and the local hook.
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import {
  createSimpleStore,
  StoreProvider,
  useActions,
  useLocalActions,
  useStore,
  type Action,
} from '@input-actions/core';
import { createJotaiStore, ensureJotaiLoaded } from '@input-actions/jotai';
import { createMobxStore, ensureMobxLoaded } from '@input-actions/mobx';
import { createReduxStore, ensureReduxToolkitLoaded } from '@input-actions/redux';
import { createThingStore, ensureThingAtomLoaded } from '@input-actions/thi-ng';
import { createZustandStore, ensureZustandLoaded } from '@input-actions/zustand';

const initialState = () => ({ q: '', checked: false, tags: [] as string[], n: 0 });

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => { await ensureReduxToolkitLoaded(); return createReduxStore(s); }],
  ['ZustandAdapter', async (s) => { await ensureZustandLoaded(); return createZustandStore(s); }],
  ['JotaiAdapter', async (s) => { await ensureJotaiLoaded(); return createJotaiStore(s); }],
  ['ThingAdapter', async (s) => { await ensureThingAtomLoaded(); return createThingStore(s); }],
  ['MobxAdapter', async (s) => { await ensureMobxLoaded(); return createMobxStore(s); }],
];

type Runner = (actions: Action[], event: React.SyntheticEvent) => Promise<any>;

const runners: Array<[string, Runner]> = [
  ...stores.map(([name, create]): [string, Runner] => [
    name,
    async (actions, event) => {
      const store = await create(initialState());
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store}>{children}</StoreProvider>
      );
      const { result } = renderHook(
        () => ({ state: useStore<any>(), actions: useActions() }),
        { wrapper },
      );
      act(() => result.current.actions(actions)(event));
      return result.current.state;
    },
  ]),
  [
    'useLocalActions',
    async (actions, event) => {
      const { result } = renderHook(() => useLocalActions(initialState() as any));
      act(() => result.current.actions(actions)(event));
      return result.current.state;
    },
  ],
];

const fakeEvent = (target: Record<string, unknown>) => {
  const preventDefault = vi.fn();
  return {
    event: { target, preventDefault, type: 'change' } as unknown as React.SyntheticEvent,
    preventDefault,
  };
};

describe.each(runners)('%s — event placeholders', (_name, run) => {
  test('top-level placeholder resolves (baseline)', async () => {
    const { event } = fakeEvent({ value: 'typed' });
    const s = await run([['action/save', ['q'], 'event/target.value']], event);
    expect(s.q).toBe('typed');
  });

  test('placeholder inside a batch member resolves', async () => {
    const { event } = fakeEvent({ value: 'typed', checked: true });
    const s = await run(
      [['action/batch', [
        ['action/save', ['q'], 'event/target.value'],
        ['action/save', ['checked'], 'event/target.checked'],
        ['action/increment', ['n']],
      ]]],
      event,
    );
    expect(s.q).toBe('typed');
    expect(s.checked).toBe(true);
    expect(s.n).toBe(1);
  });

  test('placeholder inside a nested batch resolves', async () => {
    const { event } = fakeEvent({ value: 'deep' });
    const s = await run(
      [['action/batch', [['action/batch', [['action/push', ['tags'], 'event/target.value']]]]]],
      event,
    );
    expect(s.tags).toEqual(['deep']);
  });

  test('action/event inside a batch runs its side effect', async () => {
    const { event, preventDefault } = fakeEvent({ value: 'x' });
    const s = await run(
      [['action/batch', [
        ['action/event', 'event/preventDefault'],
        ['action/save', ['q'], 'event/target.value'],
      ]]],
      event,
    );
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(s.q).toBe('x');
  });
});
