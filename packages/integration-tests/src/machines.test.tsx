// Machines across every adapter and the local hook: async -> machine round
// trips, chained transitions, visit-scoped timers and the initialState
// fallback (ADR 0025). Same scenario, same result, everywhere.
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  createSimpleStore,
  StoreProvider,
  useDispatch,
  useLocalActions,
  useStateMachine,
  useStore,
  type Action,
  type AsyncHandlers,
  type StateMachineDefinition,
} from '@input-actions/core';
import { createJotaiStore, ensureJotaiLoaded } from '@input-actions/jotai';
import { createMobxStore, ensureMobxLoaded } from '@input-actions/mobx';
import { createReduxStore, ensureReduxToolkitLoaded } from '@input-actions/redux';
import { createThingStore, ensureThingAtomLoaded } from '@input-actions/thi-ng';
import { createZustandStore, ensureZustandLoaded } from '@input-actions/zustand';

// Adapters load their peer libs lazily; do it once with real timers so the
// fake-timer tests below never wait on a dynamic import.
beforeAll(async () => {
  await Promise.all([
    ensureReduxToolkitLoaded(),
    ensureZustandLoaded(),
    ensureJotaiLoaded(),
    ensureThingAtomLoaded(),
    ensureMobxLoaded(),
  ]);
});

afterEach(() => {
  vi.useRealTimers();
});

// fetch: idle -> loading (onEnter starts the request) -> done | failed.
const fetcher: StateMachineDefinition = {
  name: 'fetch',
  initialState: 'idle',
  states: {
    idle: { allowedTransitions: ['loading'] },
    loading: {
      allowedTransitions: ['done', 'failed'],
      onEnter: [
        ['action/async', 'load', 'load', {
          onSuccess: [['action/save', ['got'], true], ['machine/transition', 'fetch', 'done']],
          onError: [['machine/transition', 'fetch', 'failed']],
        }],
      ],
    },
    done: { allowedTransitions: ['idle'] },
    failed: { allowedTransitions: ['loading'] },
  },
};

// steps: a -> b -> c, where entering b moves straight on to c.
const steps: StateMachineDefinition = {
  name: 'steps',
  initialState: 'a',
  states: {
    a: { allowedTransitions: ['b'] },
    b: {
      allowedTransitions: ['c'],
      onEnter: [['action/push', ['log'], 'b'], ['machine/transition', 'steps', 'c']],
    },
    c: {
      allowedTransitions: ['a', 'x'],
      onEnter: [['action/push', ['log'], 'c'], ['machine/delay', 'steps', 'a', 1000, []]],
    },
    x: { allowedTransitions: ['a'] },
  },
};

const machines = [fetcher, steps];

const handlers = (fail: boolean): AsyncHandlers => ({
  load: async () => {
    await Promise.resolve();
    if (fail) throw new Error('boom');
    return 'data';
  },
});

const initialState = () => ({ fetch: { mode: 'idle' }, log: [] as string[], _async: {} });

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => createReduxStore(s)],
  ['ZustandAdapter', async (s) => createZustandStore(s)],
  ['JotaiAdapter', async (s) => createJotaiStore(s)],
  ['ThingAdapter', async (s) => createThingStore(s)],
  ['MobxAdapter', async (s) => createMobxStore(s)],
];

type H = {
  state: () => any;
  mode: (name: string) => string | undefined;
  dispatch: (a: Action) => void;
  unmount: () => void;
};
type Mount = (init: any, opts?: { fail?: boolean }) => Promise<H>;

const harnesses: Array<[string, Mount]> = [
  ...stores.map(([name, create]): [string, Mount] => [
    name,
    async (init, opts) => {
      const store = await create(init);
      const asyncHandlers = handlers(!!opts?.fail);
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store} asyncHandlers={asyncHandlers} stateMachines={machines}>
          {children}
        </StoreProvider>
      );
      const { result, unmount } = renderHook(
        () => ({
          state: useStore<any>(),
          dispatch: useDispatch(),
          fetch: useStateMachine('fetch'),
          steps: useStateMachine('steps'),
        }),
        { wrapper },
      );
      return {
        state: () => result.current.state,
        mode: (n) => (result.current as any)[n].currentMode,
        dispatch: (a) => result.current.dispatch(a),
        unmount,
      };
    },
  ]),
  [
    'useLocalActions',
    async (init, opts) => {
      const asyncHandlers = handlers(!!opts?.fail);
      const { result, unmount } = renderHook(() =>
        useLocalActions(init, asyncHandlers, machines),
      );
      return {
        state: () => result.current.state,
        mode: (n) => result.current.getMachine(n).currentMode,
        dispatch: (a) => result.current.dispatch(a),
        unmount,
      };
    },
  ],
];

const settle = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const tick = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

describe.each(harnesses)('%s — machines', (_name, mount) => {
  test('async round trip: onEnter request -> onSuccess transition', async () => {
    const h = await mount(initialState());
    act(() => h.dispatch(['machine/transition', 'fetch', 'loading']));
    expect(h.mode('fetch')).toBe('loading');
    await settle();
    expect(h.mode('fetch')).toBe('done');
    expect(h.state().got).toBe(true);
    expect(h.state()._async.load.status).toBe('success');
    expect(h.state().fetch.error).toBeUndefined();
  });

  test('async round trip: onError transition', async () => {
    const h = await mount(initialState(), { fail: true });
    act(() => h.dispatch(['machine/transition', 'fetch', 'loading']));
    await settle();
    expect(h.mode('fetch')).toBe('failed');
    expect(h.state()._async.load.status).toBe('error');
  });

  test('chained transitions in one dispatch: onEnter of b moves on to c', async () => {
    vi.useFakeTimers();
    const h = await mount({ steps: { mode: 'a' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'steps', 'b']));
    expect(h.mode('steps')).toBe('c');
    expect(h.state().log).toEqual(['b', 'c']);
    expect(h.state().steps.error).toBeUndefined();
  });

  test('delay from onEnter fires while the machine stays put', async () => {
    vi.useFakeTimers();
    const h = await mount({ steps: { mode: 'a' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'steps', 'b']));
    await tick(1000);
    expect(h.mode('steps')).toBe('a');
  });

  test('delay is dropped once the machine leaves the state', async () => {
    vi.useFakeTimers();
    const h = await mount({ steps: { mode: 'a' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'steps', 'b'])); // -> c, delay armed
    act(() => h.dispatch(['machine/transition', 'steps', 'x']));
    await tick(1000);
    expect(h.mode('steps')).toBe('x');
    expect(h.state().steps.error).toBeUndefined();
  });

  test('pending machine timers are cleared on unmount', async () => {
    vi.useFakeTimers();
    const h = await mount({ steps: { mode: 'a' }, log: [] });
    act(() => h.dispatch(['machine/transition', 'steps', 'b'])); // delay armed
    act(() => h.dispatch(['machine/retry', 'fetch', 'done', 3, []])); // idle -> done not allowed: backoff armed
    expect(vi.getTimerCount()).toBe(2);
    h.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  test('no slice in state: initialState is the mode, first transition creates it', async () => {
    const h = await mount({ log: [], _async: {} });
    expect(h.mode('fetch')).toBe('idle');
    expect(h.mode('steps')).toBe('a');
    act(() => h.dispatch(['machine/transition', 'fetch', 'loading']));
    await settle();
    expect(h.state().fetch.mode).toBe('done');
  });
});
