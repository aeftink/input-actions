/**
 * Store adapter for Zustand: app state in a Zustand store you can share with other Zustand code.
 *
 * @packageDocumentation
 */
// The vanilla store, not `create` from 'zustand': the adapter only needs
// getState/setState/subscribe, and the React binding would load React
// through zustand's optional peer for nothing. Named `createStore` exists
// from 4.3 on, hence the peer floor.
import { createStore } from 'zustand/vanilla';
import type { Action, Store } from '@input-actions/core/adapter';
import { applyAction, createStoreLogger } from '@input-actions/core/adapter';

/**
 * Zustand adapter. `zustand` is a peer dependency and is statically
 * imported — so construction is synchronous and SSR-friendly. The async
 * helpers below stay for back-compat with consumers that already wrote
 * `await createZustandStore(...)`; they resolve immediately.
 */
export class ZustandAdapter<TState = any> implements Store<TState> {
  private initialState: TState;
  private zustandStore: any;
  private listeners: Set<(state: TState) => void> = new Set();
  private logger = createStoreLogger('ZustandAdapter');
  // `useSyncExternalStore` requires getState to return a STABLE reference
  // when nothing changed. Zustand's state holds an internal `_dispatch`
  // closure we have to strip — but spreading on every call breaks that
  // stability and causes an infinite render loop. Cache against the inner
  // Zustand reference and only re-spread on actual changes.
  private cachedAppState: TState | null = null;
  private lastInnerState: any = null;

  constructor(initialState: TState) {
    this.logger.debug('Creating Zustand adapter with initial state:', initialState);

    // Store initial state
    this.initialState = initialState;

    // CRITICAL: Bind all methods to preserve 'this' context when passed around
    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);

    try {
      this.createZustandStore(initialState);
      this.logger.debug('Zustand adapter created successfully with bound methods');
    } catch (error) {
      this.logger.error('Failed to create Zustand store in constructor:', error);
      throw error;
    }
  }

  private createZustandStore(initialState: TState): void {
    try {
      this.logger.debug('Creating Zustand store with initial state:', initialState);

      this.zustandStore = createStore((set: any, get: any) => ({
        ...initialState,
        // Internal dispatch method for Zustand
        _dispatch: (action: Action) => {
          this.logger.debug('Zustand internal dispatch called with:', action);
          this.handleZustandAction(set, get, action);
        }
      }));

      this.logger.debug('Zustand store created successfully');
    } catch (error) {
      this.logger.error('Error in createZustandStore:', error);
      throw error;
    }
  }

  private handleZustandAction(set: any, _get: any, action: Action): void {
    set((state: any) => {
      // Strip the internal `_dispatch` sentinel, apply the action via the
      // shared reducer, re-attach `_dispatch` so the Zustand store still has
      // the right shape.
      const { _dispatch, ...appState } = state;
      const next = applyAction(appState, action, this.initialState);
      if (next === appState) return state; // no-op (unknown action)
      return { ...next, _dispatch };
      // Replace, not Zustand's default shallow merge, or top-level keys that
      // `action/delete` or a full `action/reset` removed would survive.
    }, true);

    // Notify custom listeners — Zustand's own subscribe also fires.
    const currentState = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(currentState);
      } catch (error) {
        this.logger.error('Error calling Zustand listener:', error);
      }
    });
  }

  getState(): TState {
    const innerState = this.zustandStore.getState();
    if (innerState !== this.lastInnerState) {
      const { _dispatch, ...appState } = innerState;
      this.cachedAppState = appState as TState;
      this.lastInnerState = innerState;
    }
    return this.cachedAppState!;
  }

  subscribe(listener: (state: TState) => void): () => void {
    this.logger.debug('Zustand: Adding custom listener');
    this.listeners.add(listener);

    // Also subscribe to Zustand's built-in subscription
    const unsubscribeZustand = this.zustandStore.subscribe(
      (state: any) => {
        const { _dispatch, ...appState } = state;
        listener(appState as TState);
      }
    );

    return () => {
      this.logger.debug('Zustand: Removing custom listener');
      this.listeners.delete(listener);
      unsubscribeZustand();
    };
  }

  dispatch(action: Action): void {
    this.logger.debug('Zustand: Dispatching action:', action);

    if (action[0].startsWith('action/async') || action[0].startsWith('machine/')) {
      this.logger.warn(
        `ZustandAdapter received '${action[0]}' — async and machine actions are interpreted ` +
          `by the executor inside StoreProvider / useLocalActions, not the adapter's sync dispatch. ` +
          `From handlers, prefer FSM onEnter or action-level onSuccess/onError for cascade effects.`,
      );
      return;
    }

    // Call the internal dispatch method
    this.zustandStore.getState()._dispatch(action);
  }

}

/**
 * Construct a Zustand-backed store synchronously. Suitable for SSR — call
 * from inside a render function or `useMemo` without awaiting.
 */
export const createZustandStoreSync = <TState = any>(initialState: TState): Store<TState> =>
  new ZustandAdapter(initialState);

/**
 * Async wrapper retained for back-compat with consumers that awaited the
 * old dynamic-import based factory. Resolves immediately now.
 */
export const createZustandStore = async <TState = any>(initialState: TState): Promise<Store<TState>> =>
  new ZustandAdapter(initialState);

/**
 * Always true — kept for back-compat. `zustand` is a static peer dep; if you
 * imported this module, it is available.
 */
export const isZustandAvailable = (): boolean => true;

/** Back-compat no-op. Resolves immediately. */
export const ensureZustandLoaded = async (): Promise<boolean> => true;
