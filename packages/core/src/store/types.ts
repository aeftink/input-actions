import { Action } from '../types.js';

/**
 * Generic interface that any state management library must implement
 */
export interface Store<TState = any> {
  /**
   * Get the current state
   */
  getState(): TState;

  /**
   * Subscribe to state changes
   * Returns an unsubscribe function
   */
  subscribe(listener: (state: TState) => void): () => void;

  /**
   * Dispatch an action to update state
   */
  dispatch(action: Action): void;
}

/**
 * Context for providing the store to React components
 */
export interface StoreContext<TState = any> {
  store: Store<TState>;
}
