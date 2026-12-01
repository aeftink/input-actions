/**
 * Store adapter for Redux Toolkit: app state in a Redux store, with Redux DevTools outside production.
 *
 * @packageDocumentation
 */
import * as toolkit from '@reduxjs/toolkit';
import type { Action, Store } from '@input-actions/core/adapter';
import { applyAction, createStoreLogger } from '@input-actions/core/adapter';

// RTK 1.9 is CommonJS only, and Node can't see its named exports from an ES
// module, so they arrive on `default`. RTK 2 and bundlers give real named
// exports. Reading through the namespace works for both.
const rtk = (toolkit as unknown as { default?: typeof toolkit }).default ?? toolkit;
const { configureStore, createSlice } = rtk;

/**
 * Redux adapter. `@reduxjs/toolkit` is a peer dependency and is statically
 * imported — so construction is synchronous and SSR-friendly. The async
 * helpers below stay for back-compat with consumers that already wrote
 * `await createReduxStore(...)`; they resolve immediately.
 */
export class ReduxAdapter<TState = any> implements Store<TState> {
  private reduxStore: ReturnType<typeof configureStore>;
  private initialState: TState;
  private logger = createStoreLogger('ReduxAdapter');

  constructor(initialState: TState) {
    this.initialState = initialState;

    // Bind so methods can be passed around without losing `this`.
    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);

    const storedInitialState = this.initialState;
    const slice = createSlice({
      name: 'inputActions',
      initialState: initialState as any,
      reducers: {
        // Returning a non-undefined value from an immer reducer replaces
        // the draft outright — exactly what `applyAction` needs.
        executeAction: (_state: any, reduxAction: { payload: Action }) =>
          applyAction(_state, reduxAction.payload, storedInitialState),
      },
    });

    this.reduxStore = configureStore({
      reducer: slice.reducer,
      devTools: process.env.NODE_ENV !== 'production',
    });
  }

  getState(): TState {
    return this.reduxStore.getState() as TState;
  }

  subscribe(listener: (state: TState) => void): () => void {
    return this.reduxStore.subscribe(() => listener(this.getState()));
  }

  dispatch(action: Action): void {
    if (action[0].startsWith('action/async') || action[0].startsWith('machine/')) {
      this.logger.warn(
        `ReduxAdapter received '${action[0]}' — async and machine actions are interpreted ` +
          `by the executor inside StoreProvider / useLocalActions, not the adapter's sync dispatch. ` +
          `From handlers, prefer FSM onEnter or action-level onSuccess/onError for cascade effects.`,
      );
      return;
    }

    this.reduxStore.dispatch({
      type: 'inputActions/executeAction',
      payload: action,
    });
  }
}

/**
 * Construct a redux-backed store synchronously. Suitable for SSR — call
 * from inside a render function or `useMemo` without awaiting.
 */
export function createReduxStoreSync<TState = any>(
  initialState: TState,
): Store<TState> {
  return new ReduxAdapter(initialState);
}

/**
 * Async wrapper retained for back-compat with consumers that awaited the
 * old dynamic-import based factory. Resolves immediately now.
 */
export async function createReduxStore<TState = any>(
  initialState: TState,
): Promise<Store<TState>> {
  return new ReduxAdapter(initialState);
}

/**
 * Always true — kept for back-compat. `@reduxjs/toolkit` is a static peer
 * dep; if you imported this module, the toolkit is available.
 */
export function isReduxToolkitAvailable(): boolean {
  return true;
}

/** Back-compat no-op. Resolves immediately. */
export async function ensureReduxToolkitLoaded(): Promise<boolean> {
  return true;
}
