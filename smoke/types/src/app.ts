// The Register augmentation has to reach useBoundActions under both
// resolution modes, and the public types have to line up across packages.
import { createSimpleStore, useBoundActions, type Action, type Store } from '@input-actions/core';
import { createReduxStoreSync, type ReduxAdapter } from '@input-actions/redux';
import { formatCountdown } from '@input-actions/timers';
import { __resetForTest } from '@input-actions/timers/testing';
import './bindings.js';

const action: Action = ['action/save', ['count'], 1];
const simple: Store<{ count: number }> = createSimpleStore({ count: 0 });
const redux: Store<{ count: number }> = createReduxStoreSync({ count: 0 });
simple.dispatch(action);
redux.dispatch(action);
export type { ReduxAdapter };

export function useTyped() {
  useBoundActions('counter').onIncrement?.();
  useBoundActions('todo-item', { id: 'a' }).onToggle?.();
  // @ts-expect-error unknown binding id
  useBoundActions('countr');
  // @ts-expect-error params are required for a factory entry
  useBoundActions('todo-item');
}

const label: string = formatCountdown(1_000);
__resetForTest();
export { label };
