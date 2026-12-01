// src/store/adapters/SimpleAdapter.ts
import { Action } from '../../types.js';
import { createStoreLogger } from '../../utils/logger.js';
import { applyAction } from '../applyAction.js';
import { Store } from '../types.js';

/**
 * Simple store implementation using just plain JavaScript objects.
 * No external dependencies required. Sync action handling delegates to
 * `applyAction` — the shared pure reducer.
 */
export class SimpleStore<TState = any> implements Store<TState> {
  private state: TState;
  private initialState: TState;
  private listeners: Set<(state: TState) => void> = new Set();
  private logger = createStoreLogger('SimpleStore');

  constructor(initialState: TState) {
    this.logger.debug('Constructor called with initial state:', initialState);

    if (initialState === undefined || initialState === null) {
      this.logger.error('Initial state is null or undefined!');
      this.state = {} as TState;
      this.initialState = {} as TState;
    } else {
      this.state = initialState;
      this.initialState = initialState;
    }

    // Bind methods so `this` is preserved when they're passed around.
    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);
  }

  getState(): TState {
    return this.state;
  }

  subscribe(listener: (state: TState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  dispatch(action: Action): void {
    const [actionType] = action;

    // Async + machine actions are routed upstream — adapters don't see them
    // as state writes. If one slips through, warn (likely a bug).
    if (
      actionType.startsWith('action/async') ||
      actionType.startsWith('machine/')
    ) {
      this.logger.warn(
        `SimpleStore received ${actionType} — should be handled by the dispatch chain, not the adapter.`,
      );
      return;
    }

    const next = applyAction(this.state, action, this.initialState);
    if (next === this.state) return; // no-op (unknown action type)

    this.state = next;
    this.listeners.forEach((listener) => {
      try {
        listener(this.state);
      } catch (error) {
        this.logger.error('Error in listener:', error);
      }
    });
  }
}

/** A dependency-free store for `StoreProvider`. The default choice when you don't need another library's ecosystem. */
export const createSimpleStore = <TState = any>(
  initialState: TState,
): Store<TState> => {
  return new SimpleStore(initialState);
};
