// An async or machine action sent straight to an adapter's sync dispatch
// (bypassing StoreProvider's executor) is a bug in the caller. Every adapter
// warns and leaves state untouched, so it isn't silently dropped (#16).
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { createSimpleStore, type Action } from '@input-actions/core';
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

const stores: Array<[string, (init: any) => Promise<any>]> = [
  ['SimpleAdapter', async (s) => createSimpleStore(s)],
  ['ReduxAdapter', async (s) => createReduxStore(s)],
  ['ZustandAdapter', async (s) => createZustandStore(s)],
  ['JotaiAdapter', async (s) => createJotaiStore(s)],
  ['ThingAdapter', async (s) => createThingStore(s)],
  ['MobxAdapter', async (s) => createMobxStore(s)],
];

const routed: Action[] = [
  ['machine/transition', 'door', 'open'],
  ['machine/force', 'door', 'open'],
  ['machine/delay', 'door', 'open', 10, []],
  ['action/async', 'load', 'load'],
];

const init = () => ({ door: { mode: 'closed' }, n: 0, _async: {} });

describe.each(stores)('%s — sync dispatch guard', (_name, create) => {
  test.each(routed.map((a) => [a[0], a] as const))(
    '%s warns and changes nothing',
    async (type, action) => {
      const store = await create(init());
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const before = store.getState();
      const listener = vi.fn();
      const unsubscribe = store.subscribe(listener);
      store.dispatch(action);
      unsubscribe();
      expect(store.getState()).toBe(before);
      expect(store.getState().door.mode).toBe('closed');
      expect(listener).not.toHaveBeenCalled();
      expect(warn.mock.calls.some((c) => String(c[0]).includes(type))).toBe(true);
    },
  );

  test('sync actions still apply (control)', async () => {
    const store = await create(init());
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    store.dispatch(['action/increment', ['n']]);
    expect(store.getState().n).toBe(1);
    expect(warn).not.toHaveBeenCalled();
  });
});
