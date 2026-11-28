// `action/batch` with nested async / machine members, across every adapter
// and the local hook. The adapter reducer only applies sync actions, so
// StoreProvider must split mixed batches (sync runs -> adapter, others ->
// full dispatch). Same batch, same final state, everywhere.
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
  type AsyncHandlers,
  type StateMachineDefinition,
} from '@input-actions/core';
import { createJotaiStore, ensureJotaiLoaded } from '@input-actions/jotai';
import { createMobxStore, ensureMobxLoaded } from '@input-actions/mobx';
import { createReduxStore, ensureReduxToolkitLoaded } from '@input-actions/redux';
import { createThingStore, ensureThingAtomLoaded } from '@input-actions/thi-ng';
import { createZustandStore, ensureZustandLoaded } from '@input-actions/zustand';

const machine: StateMachineDefinition = {
  name: 'm',
  initialState: 'idle',
  states: {
    idle: { allowedTransitions: ['busy'] },
    busy: {
      allowedTransitions: ['idle'],
      invariants: (s) => (s.ready ? null : 'not ready'),
      onEnter: [['action/push', ['log'], 'enter:busy']],
    },
  },
};

const initialState = () => ({
  m: { mode: 'idle' },
  ready: false,
  n: 0,
  log: [] as string[],
  _async: {},
});

const handlers: AsyncHandlers = {
  load: async () => {
    await Promise.resolve();
    return 'data';
  },
};

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => { await ensureReduxToolkitLoaded(); return createReduxStore(s); }],
  ['ZustandAdapter', async (s) => { await ensureZustandLoaded(); return createZustandStore(s); }],
  ['JotaiAdapter', async (s) => { await ensureJotaiLoaded(); return createJotaiStore(s); }],
  ['ThingAdapter', async (s) => { await ensureThingAtomLoaded(); return createThingStore(s); }],
  ['MobxAdapter', async (s) => { await ensureMobxLoaded(); return createMobxStore(s); }],
];

type Runner = (actions: Action[]) => Promise<any>;

const runners: Array<[string, Runner]> = [
  ...stores.map(([name, create]): [string, Runner] => [
    name,
    async (actions) => {
      const store = await create(initialState());
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store} asyncHandlers={handlers} stateMachines={[machine]}>
          {children}
        </StoreProvider>
      );
      const { result } = renderHook(
        () => ({ state: useStore<any>(), dispatch: useDispatch() }),
        { wrapper },
      );
      await act(async () => {
        actions.forEach((a) => result.current.dispatch(a));
        await new Promise((r) => setTimeout(r, 0));
      });
      return result.current.state;
    },
  ]),
  [
    'useLocalActions',
    async (actions) => {
      const { result } = renderHook(() =>
        useLocalActions(initialState() as any, handlers, [machine]),
      );
      await act(async () => {
        actions.forEach((a) => result.current.dispatch(a));
        await new Promise((r) => setTimeout(r, 0));
      });
      return result.current.state;
    },
  ],
];

// Drop volatile async timestamps so states compare across runners.
const normalise = (s: any) => {
  const out = structuredClone(s);
  for (const op of Object.values<any>(out._async ?? {})) {
    delete op.startTime;
    delete op.endTime;
  }
  return out;
};

describe.each(runners)('%s — action/batch with nested non-sync members', (_name, run) => {
  test('nested machine transition runs and sees preceding sync writes', async () => {
    const s = await run([['action/batch', [
      ['action/save', ['ready'], true],
      ['machine/transition', 'm', 'busy'],
    ]]]);
    expect(s.m.mode).toBe('busy');
    expect(s.m.error).toBeUndefined();
    expect(s.log).toEqual(['enter:busy']);
  });

  test('member order is preserved (transition before save stays blocked)', async () => {
    const s = await run([['action/batch', [
      ['machine/transition', 'm', 'busy'],
      ['action/save', ['ready'], true],
    ]]]);
    expect(s.m.mode).toBe('idle');
    expect(s.m.error).toMatch(/not ready/);
    expect(s.ready).toBe(true);
  });

  test('nested async runs and its onSuccess lands', async () => {
    const s = await run([['action/batch', [
      ['action/increment', ['n']],
      ['action/async', 'op', 'load', { onSuccess: [['action/save', ['got'], true]] }],
    ]]]);
    expect(s.n).toBe(1);
    expect(s._async.op.status).toBe('success');
    expect(s._async.op.data).toBe('data');
    expect(s.got).toBe(true);
  });

  test('nested batches flatten through dispatch', async () => {
    const s = await run([['action/batch', [
      ['action/batch', [
        ['action/save', ['ready'], true],
        ['machine/transition', 'm', 'busy'],
      ]],
      ['action/increment', ['n']],
    ]]]);
    expect(s.m.mode).toBe('busy');
    expect(s.n).toBe(1);
  });
});

describe('action/batch — identical final state across every adapter and local', () => {
  const mixed: Action[] = [['action/batch', [
    ['action/increment', ['n']],
    ['action/save', ['ready'], true],
    ['machine/transition', 'm', 'busy'],
    ['action/push', ['log'], 'after'],
    ['action/async', 'op', 'load', { onSuccess: [['machine/transition', 'm', 'idle']] }],
    ['action/batch', [['action/increment', ['n']], ['action/increment', ['n']]]],
  ]]];

  test('mixed batch converges', async () => {
    // Sequential: concurrent renderHook/act scopes would interleave.
    const results: Array<readonly [string, any]> = [];
    for (const [name, run] of runners) {
      results.push([name, normalise(await run(mixed))]);
    }
    const [, reference] = results[0];
    expect(reference.n).toBe(3);
    expect(reference.m.mode).toBe('idle'); // busy, then async onSuccess -> idle
    expect(reference.log).toEqual(['enter:busy', 'after']);
    for (const [name, state] of results) {
      expect({ name, state }).toEqual({ name, state: reference });
    }
  });
});

// Machine error lifecycle across every adapter + local: a rejected
// transition writes `m.error`; the next successful one removes the key.
describe.each(runners)('%s — machine error cleared by next success', (_name, run) => {
  test('reject, then succeed', async () => {
    const s = await run([
      ['machine/transition', 'm', 'busy'], // rejected: not ready
      ['action/save', ['ready'], true],
      ['machine/transition', 'm', 'busy'],
    ]);
    expect(s.m.mode).toBe('busy');
    expect('error' in s.m).toBe(false);
  });

  test('a rejection after success still writes the error', async () => {
    const s = await run([
      ['action/save', ['ready'], true],
      ['machine/transition', 'm', 'busy'],
      ['machine/transition', 'm', 'nope'],
    ]);
    expect(s.m.mode).toBe('busy');
    expect(s.m.error).toMatch(/Invalid target state: nope/);
  });
});
