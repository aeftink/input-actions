import {
  createThingStoreSync,
  ensureThingAtomLoaded,
  ThingAdapter,
} from '@input-actions/thi-ng';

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

// Wait for the adapter's dynamic @thi.ng/atom import to finish, then build a
// store with the History wrapper enabled. `createThingStoreSync` returns the
// concrete `ThingAdapter<TState>` so `undo`/`redo`/`canUndo`/`canRedo` are
// accessible without a cast.
await ensureThingAtomLoaded();
export const store: ThingAdapter<AppState> = createThingStoreSync<AppState>(
  initialState,
  // Every dispatched action becomes an undoable step. maxLen caps the stack
  // so memory stays bounded for long sessions.
  { history: { maxLen: 50 } },
);
