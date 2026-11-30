// Plain Node, no bundler: every adapter loads and a dispatch lands.
import assert from 'node:assert/strict';
import { applyAction, createSimpleStore } from '@input-actions/core';
import { createReduxStoreSync } from '@input-actions/redux';
import { createZustandStore } from '@input-actions/zustand';
import { createJotaiStore } from '@input-actions/jotai';
import { createMobxStore } from '@input-actions/mobx';
import { createThingStore } from '@input-actions/thi-ng';
import { formatCountdown } from '@input-actions/timers';
import { __resetForTest } from '@input-actions/timers/testing';

assert.deepEqual(applyAction({ n: 1 }, ['action/increment', ['n']]), { n: 2 });

const stores = {
  simple: createSimpleStore({ n: 1 }),
  redux: createReduxStoreSync({ n: 1, _async: {} }),
  zustand: await createZustandStore({ n: 1, _async: {} }),
  jotai: await createJotaiStore({ n: 1, _async: {} }),
  mobx: await createMobxStore({ n: 1, _async: {} }),
  thing: await createThingStore({ n: 1, _async: {} }),
};
for (const [name, store] of Object.entries(stores)) {
  store.dispatch(['action/save', ['n'], 2]);
  assert.equal(store.getState().n, 2, name);
}

assert.equal(formatCountdown(65_000), '1:05');
__resetForTest();
console.log('node: ok');
