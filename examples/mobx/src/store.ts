import { autorun } from 'mobx';
import {
  createMobxStoreSync,
  ensureMobxLoaded,
  MobxAdapter,
} from '@input-actions/mobx';

/* ---------- Domain types ---------- */

export interface Todo {
  id: string;
  text: string;
  done: boolean;
}

export interface AppState {
  todos: Todo[];
  draft: string;
}

/* ---------- Initial state + store ---------- */

const initialState: AppState = {
  todos: [],
  draft: '',
};

// Wait for the adapter's dynamic MobX import to resolve, then build the
// store. `MobxAdapter` is the concrete return type so consumers can reach
// `getBox()` for autorun/reaction without a cast.
await ensureMobxLoaded();
export const store: MobxAdapter<AppState> = createMobxStoreSync<AppState>(
  initialState,
);

/* ---------- MobX reactive primitive on the same store ---------- */

// `autorun` runs once at setup and then on every change to anything it
// reads. This is the MobX-specific value proposition — reactive reads
// outside React, declared once, no manual subscription cleanup.
//
// Updates `document.title` to show the count of incomplete todos. Pure
// side effect; nothing dispatches back into the store.
autorun(() => {
  const state: AppState = store.getBox().get();
  const active = state.todos.filter((t: Todo) => !t.done).length;
  document.title = active ? `(${active}) Todos` : 'Todos';
});
