// machine/sequence pre-validation sees the sync writes of earlier steps
// (their onEnter/onExit and step.actions), so a later step's invariant can
// depend on them, while the sequence stays atomic: nothing commits unless
// every step passes (ADR 0012). Every adapter plus the local hook.
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { beforeAll, describe, expect, test } from 'vitest';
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

beforeAll(async () => {
  await Promise.all([
    ensureReduxToolkitLoaded(),
    ensureZustandLoaded(),
    ensureJotaiLoaded(),
    ensureThingAtomLoaded(),
    ensureMobxLoaded(),
  ]);
});

// cart -> payment -> processing -> confirmed.
// Entering `payment` records the method; `processing` needs a token;
// `confirmed` needs the method that `payment`'s onEnter wrote.
const checkout: StateMachineDefinition = {
  name: 'checkout',
  initialState: 'cart',
  states: {
    cart: { allowedTransitions: ['payment'] },
    payment: {
      allowedTransitions: ['processing', 'cart'],
      onEnter: [['action/save', ['payment', 'method'], 'card']],
    },
    processing: {
      allowedTransitions: ['confirmed'],
      invariants: (s) => (s.payment?.token ? null : 'token required'),
    },
    confirmed: {
      allowedTransitions: [],
      invariants: (s) => (s.payment?.method === 'card' ? null : 'method required'),
      onEnter: [['action/push', ['log'], 'confirmed']],
    },
  },
};

const handlers: AsyncHandlers = {
  token: async () => 'tok_async',
};

const init = (token: string | null = null) => ({
  checkout: { mode: 'cart' },
  payment: { token, method: null as string | null },
  log: [] as string[],
  _async: {},
});

type H = { state: () => any; dispatch: (a: Action) => void };
type Mount = (init: any) => Promise<H>;

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => createReduxStore(s)],
  ['ZustandAdapter', async (s) => createZustandStore(s)],
  ['JotaiAdapter', async (s) => createJotaiStore(s)],
  ['ThingAdapter', async (s) => createThingStore(s)],
  ['MobxAdapter', async (s) => createMobxStore(s)],
];

const harnesses: Array<[string, Mount]> = [
  ...stores.map(([name, create]): [string, Mount] => [
    name,
    async (initial) => {
      const store = await create(initial);
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store} asyncHandlers={handlers} stateMachines={[checkout]}>
          {children}
        </StoreProvider>
      );
      const { result } = renderHook(
        () => ({ state: useStore<any>(), dispatch: useDispatch() }),
        { wrapper },
      );
      return {
        state: () => result.current.state,
        dispatch: (a) => result.current.dispatch(a),
      };
    },
  ]),
  [
    'useLocalActions',
    async (initial) => {
      const { result } = renderHook(() =>
        useLocalActions(initial, handlers, [checkout]),
      );
      return {
        state: () => result.current.state,
        dispatch: (a) => result.current.dispatch(a),
      };
    },
  ],
];

const seq = (steps: Array<{ mode: string; actions?: Action[] }>): Action => [
  'machine/sequence',
  'checkout',
  steps,
];

describe.each(harnesses)('%s — machine/sequence projection', (_name, mount) => {
  test("a later invariant sees an earlier step's onEnter write", async () => {
    const h = await mount(init('tok_1'));
    act(() =>
      h.dispatch(seq([{ mode: 'payment' }, { mode: 'processing' }, { mode: 'confirmed' }])),
    );
    expect(h.state().checkout.mode).toBe('confirmed');
    expect(h.state().checkout.error).toBeUndefined();
    expect(h.state().payment.method).toBe('card');
    expect(h.state().log).toEqual(['confirmed']);
  });

  test("a later invariant sees an earlier step's actions", async () => {
    const h = await mount(init());
    act(() =>
      h.dispatch(
        seq([
          { mode: 'payment', actions: [['action/save', ['payment', 'token'], 'tok_2']] },
          { mode: 'processing' },
        ]),
      ),
    );
    expect(h.state().checkout.mode).toBe('processing');
    expect(h.state().payment.token).toBe('tok_2');
  });

  test('writes inside a batch are projected', async () => {
    const h = await mount(init());
    act(() =>
      h.dispatch(
        seq([
          {
            mode: 'payment',
            actions: [['action/batch', [['action/save', ['payment', 'token'], 'tok_3']]]],
          },
          { mode: 'processing' },
          { mode: 'confirmed' },
        ]),
      ),
    );
    expect(h.state().checkout.mode).toBe('confirmed');
    expect(h.state().payment.token).toBe('tok_3');
  });

  test('still atomic: a failing later step commits nothing', async () => {
    const h = await mount(init());
    act(() => h.dispatch(seq([{ mode: 'payment' }, { mode: 'processing' }])));
    expect(h.state().checkout.mode).toBe('cart');
    expect(h.state().checkout.error).toMatch(/Sequence failed at step 2: .*token required/);
    // payment's onEnter was only projected, never run.
    expect(h.state().payment.method).toBeNull();
  });

  test("projected writes don't leak when the sequence fails", async () => {
    const h = await mount(init());
    act(() =>
      h.dispatch(
        seq([
          { mode: 'payment', actions: [['action/push', ['log'], 'paid']] },
          { mode: 'cart' },
          { mode: 'processing' }, // cart -> processing isn't allowed
        ]),
      ),
    );
    expect(h.state().checkout.mode).toBe('cart');
    expect(h.state().checkout.error).toMatch(/step 3/);
    expect(h.state().log).toEqual([]);
    expect(h.state().payment.method).toBeNull();
  });

  test('async writes are not projected (they land after validation)', async () => {
    const h = await mount(init());
    act(() =>
      h.dispatch(
        seq([
          {
            mode: 'payment',
            actions: [['action/async', 'token', 'token', {
              onSuccess: [['action/save', ['payment', 'token'], 'tok_async']],
            }]],
          },
          { mode: 'processing' },
        ]),
      ),
    );
    expect(h.state().checkout.mode).toBe('cart');
    expect(h.state().checkout.error).toMatch(/token required/);
  });

  test('step order: earlier writes are visible, later ones are not', async () => {
    // The token is written by the *processing* step itself, after its own
    // invariant is checked, the same as a plain machine/transition.
    const h = await mount(init());
    act(() =>
      h.dispatch(
        seq([
          { mode: 'payment' },
          { mode: 'processing', actions: [['action/save', ['payment', 'token'], 'late']] },
        ]),
      ),
    );
    expect(h.state().checkout.mode).toBe('cart');
    expect(h.state().checkout.error).toMatch(/token required/);
  });
});
