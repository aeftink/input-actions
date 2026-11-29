// Bound handlers stay stable across renders while their inputs are
// unchanged (inline params compared shallowly, #12), and machine-rooted
// bindings that name unknown machines or states are reported (#13).
// Every adapter plus the local hook.
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import {
  createSimpleStore,
  defineBindings,
  StoreProvider,
  useBoundActions,
  useDispatch,
  useLocalActions,
  useStore,
  type Action,
  type BindingsRecord,
  type StateMachineDefinition,
} from '@input-actions/core';
import { createJotaiStore, ensureJotaiLoaded } from '@input-actions/jotai';
import { createMobxStore, ensureMobxLoaded } from '@input-actions/mobx';
import { createReduxStore, ensureReduxToolkitLoaded } from '@input-actions/redux';
import { createThingStore, ensureThingAtomLoaded } from '@input-actions/thi-ng';
import { createZustandStore, ensureZustandLoaded } from '@input-actions/zustand';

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
  vi.restoreAllMocks();
});

const door: StateMachineDefinition = {
  name: 'door',
  initialState: 'closed',
  states: {
    closed: { allowedTransitions: ['open'] },
    open: { allowedTransitions: ['closed'] },
  },
};

const bindings = defineBindings({
  row: {
    onClick: (p: { id: number }) => [['action/save', ['clicked'], p.id]],
  },
  nested: {
    onClick: (p: { ids: number[] }) => [['action/save', ['clicked'], p.ids.length]],
  },
  fixed: {
    onClick: [['action/increment', ['count']]],
  },
  door: {
    machine: 'door',
    modes: {
      closed: { onOpen: [['machine/transition', 'door', 'open']] },
      open: { onClose: [['machine/transition', 'door', 'closed']] },
    },
  },
});

const init = () => ({ door: { mode: 'closed' }, clicked: null as number | null, count: 0, _async: {} });

type Get = (id: string, params?: unknown) => Record<string, (...a: any[]) => void>;

// Each harness renders `read(get)` where `get` resolves a binding id: via
// useBoundActions under a StoreProvider, or getBoundActions locally.
type Harness = {
  renderBound: <P>(
    read: (get: Get, props: P) => any,
    initialProps: P,
    opts?: { bindings?: BindingsRecord },
  ) => Promise<{
    result: { current: any };
    rerender: (props: P) => void;
    dispatch: (a: Action) => void;
    state: () => any;
  }>;
};

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => createReduxStore(s)],
  ['ZustandAdapter', async (s) => createZustandStore(s)],
  ['JotaiAdapter', async (s) => createJotaiStore(s)],
  ['ThingAdapter', async (s) => createThingStore(s)],
  ['MobxAdapter', async (s) => createMobxStore(s)],
];

const harnesses: Array<[string, Harness]> = [
  ...stores.map(([name, create]): [string, Harness] => [
    name,
    {
      renderBound: async (read, initialProps, opts) => {
        const store = await create(init());
        const wrapper = ({ children }: { children: React.ReactNode }) => (
          <StoreProvider store={store} stateMachines={[door]} bindings={opts?.bindings ?? bindings}>
            {children}
          </StoreProvider>
        );
        const { result, rerender } = renderHook(
          (props) => ({
            out: read(useBoundActions as unknown as Get, props),
            dispatch: useDispatch(),
            state: useStore<any>(),
          }),
          { wrapper, initialProps },
        );
        return {
          result: { get current() { return result.current.out; } },
          rerender,
          dispatch: (a) => result.current.dispatch(a),
          state: () => result.current.state,
        };
      },
    },
  ]),
  [
    'useLocalActions',
    {
      renderBound: async (read, initialProps, opts) => {
        const initial = init();
        const { result, rerender } = renderHook(
          (props) => {
            const local = useLocalActions(initial, {}, [door], opts?.bindings ?? bindings);
            return {
              out: read(local.getBoundActions as unknown as Get, props),
              dispatch: local.dispatch,
              state: local.state,
            };
          },
          { initialProps },
        );
        return {
          result: { get current() { return result.current.out; } },
          rerender,
          dispatch: (a) => result.current.dispatch(a),
          state: () => result.current.state,
        };
      },
    },
  ],
];

describe.each(harnesses)('%s — bound handler stability', (_name, h) => {
  test('inline params with equal values keep the same handlers', async () => {
    const r = await h.renderBound((get, p: { id: number }) => get('row', { id: p.id }), { id: 1 });
    const first = r.result.current;
    r.rerender({ id: 1 });
    expect(r.result.current).toBe(first);
    expect(r.result.current.onClick).toBe(first.onClick);
  });

  test('changed params give new handlers that use the new params', async () => {
    const r = await h.renderBound((get, p: { id: number }) => get('row', { id: p.id }), { id: 1 });
    const first = r.result.current;
    r.rerender({ id: 2 });
    expect(r.result.current.onClick).not.toBe(first.onClick);
    act(() => r.result.current.onClick());
    expect(r.state().clicked).toBe(2);
  });

  test('params are compared one level deep', async () => {
    // A fresh nested array is a different value at depth one.
    const r = await h.renderBound((get, p: { n: number }) => get('nested', { ids: [p.n] }), { n: 1 });
    const first = r.result.current.onClick;
    r.rerender({ n: 1 });
    expect(r.result.current.onClick).not.toBe(first);
    // A shared nested reference is equal.
    const ids = [1, 2];
    const r2 = await h.renderBound((get) => get('nested', { ids }), {});
    const second = r2.result.current.onClick;
    r2.rerender({});
    expect(r2.result.current.onClick).toBe(second);
  });

  test('static bindings stay stable without params', async () => {
    const r = await h.renderBound((get) => get('fixed'), {});
    const first = r.result.current.onClick;
    r.rerender({});
    expect(r.result.current.onClick).toBe(first);
    act(() => r.result.current.onClick());
    expect(r.state().count).toBe(1);
  });

  test('a mode change rebuilds the handler set', async () => {
    const r = await h.renderBound((get) => get('door'), {});
    expect(Object.keys(r.result.current)).toEqual(['onOpen']);
    act(() => r.result.current.onOpen());
    expect(Object.keys(r.result.current)).toEqual(['onClose']);
    const open = r.result.current;
    r.rerender({});
    expect(r.result.current).toBe(open);
  });
});

describe.each(harnesses)('%s — binding validation', (_name, h) => {
  const warnings = () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    return () => spy.mock.calls.map((c) => String(c[0]));
  };

  test('a modes key that is not a machine state is reported', async () => {
    const read = warnings();
    await h.renderBound((get) => get('typo'), {}, {
      bindings: {
        typo: {
          machine: 'door',
          modes: { opne: { onClose: [['machine/transition', 'door', 'closed']] } },
          default: {},
        },
      },
    });
    const msgs = read().filter((m) => m.includes('binding "typo"'));
    expect(msgs).toHaveLength(1);
    expect(msgs[0]).toMatch(/mode "opne" is not a state of machine "door"/);
    expect(msgs[0]).toMatch(/States: \[closed, open\]/);
  });

  test('an unknown machine is reported', async () => {
    const read = warnings();
    await h.renderBound((get) => get('ghost'), {}, {
      bindings: { ghost: { machine: 'nope', modes: {} } },
    });
    expect(read().some((m) => /binding "ghost": machine "nope" is not a configured state machine/.test(m))).toBe(true);
  });

  test('valid bindings, including uncovered modes with no default, warn nothing', async () => {
    const read = warnings();
    await h.renderBound((get) => get('gated'), {}, {
      bindings: {
        ...bindings,
        // Handlers only while closed: deliberate gating, not a mistake.
        gated: { machine: 'door', modes: { closed: { onOpen: [] } } },
      },
    });
    expect(read().filter((m) => m.includes('binding "'))).toEqual([]);
  });
});
