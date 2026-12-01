// The rest of the suite builds stores with the sync factories. The async
// factories and load checks predate the static imports; they stay exported so
// existing `await createXStore(...)` callers keep working.
import { describe, expect, test } from 'vitest';
import type { Store } from '@input-actions/core';
import { createJotaiStore, ensureJotaiLoaded, isJotaiAvailable } from '@input-actions/jotai';
import { createMobxStore, ensureMobxLoaded, isMobxAvailable } from '@input-actions/mobx';
import {
  createReduxStore,
  ensureReduxToolkitLoaded,
  isReduxToolkitAvailable,
} from '@input-actions/redux';
import {
  createThingStore,
  ensureThingAtomLoaded,
  isThingAtomAvailable,
} from '@input-actions/thi-ng';
import {
  createZustandStore,
  ensureZustandLoaded,
  isZustandAvailable,
} from '@input-actions/zustand';

const adapters: Array<
  [string, (init: any) => Promise<Store<any>>, () => Promise<boolean>, () => boolean]
> = [
  ['ReduxAdapter', createReduxStore, ensureReduxToolkitLoaded, isReduxToolkitAvailable],
  ['ZustandAdapter', createZustandStore, ensureZustandLoaded, isZustandAvailable],
  ['JotaiAdapter', createJotaiStore, ensureJotaiLoaded, isJotaiAvailable],
  ['ThingAdapter', createThingStore, ensureThingAtomLoaded, isThingAtomAvailable],
  ['MobxAdapter', createMobxStore, ensureMobxLoaded, isMobxAvailable],
];

describe.each(adapters)('%s — async back-compat API', (_name, create, ensure, isAvailable) => {
  test('reports the library as available without loading it first', async () => {
    expect(isAvailable()).toBe(true);
    await expect(ensure()).resolves.toBe(true);
  });

  test('async factory resolves to a working store', async () => {
    const store = await create({ count: 0 });
    store.dispatch(['action/increment', ['count'], 2]);
    expect(store.getState().count).toBe(2);
  });
});
