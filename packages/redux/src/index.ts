import type { Action, Store } from '@input-actions/core';
import { applyAction, createStoreLogger } from '@input-actions/core';

// Dynamic import for Redux Toolkit (web-only)
let createSlice: any = null;
let configureStore: any = null;
let reduxToolkitLoaded = false;

// Load Redux Toolkit asynchronously
const loadReduxToolkit = async (): Promise<boolean> => {
  if (reduxToolkitLoaded) {
    console.log('Redux Toolkit already loaded');
    return true;
  }

  try {
    console.log('Loading Redux Toolkit...');
    const toolkit = await import('@reduxjs/toolkit');
    console.log('Redux Toolkit import successful:', toolkit);

    createSlice = toolkit.createSlice;
    configureStore = toolkit.configureStore;

    console.log('Redux functions assigned:', {
      createSlice: typeof createSlice,
      configureStore: typeof configureStore
    });

    reduxToolkitLoaded = true;
    console.log('Redux Toolkit loaded successfully');
    return true;
  } catch (error) {
    console.error('Failed to load Redux Toolkit:', error);
    return false;
  }
};

// Initialize Redux Toolkit immediately
const initPromise = loadReduxToolkit();

/**
 * Check if Redux Toolkit is available
 */
export const isReduxToolkitAvailable = (): boolean => {
  return reduxToolkitLoaded && createSlice && configureStore;
};

/**
 * Ensure Redux Toolkit is loaded
 */
export const ensureReduxToolkitLoaded = async (): Promise<boolean> => {
  await initPromise;
  return isReduxToolkitAvailable();
};

/**
 * Redux adapter for web applications
 * Uses ES6 dynamic imports for @reduxjs/toolkit
 */
export class ReduxAdapter<TState = any> implements Store<TState> {
  private reduxStore: any;
  private initialState: TState;
  private logger = createStoreLogger('ReduxAdapter');

  constructor(initialState: TState) {
    this.logger.debug('Creating Redux adapter with initial state:', initialState);

    if (!isReduxToolkitAvailable()) {
      this.logger.error('Redux Toolkit not available when creating adapter');
      throw new Error(
        'Redux Toolkit not loaded. Use createReduxStore() (async) to ensure proper initialization.'
      );
    }

    if (!createSlice || !configureStore) {
      this.logger.error('Redux Toolkit functions not available:', { createSlice: !!createSlice, configureStore: !!configureStore });
      throw new Error(
        'Redux Toolkit functions not properly loaded. createSlice and configureStore are required.'
      );
    }

    this.initialState = initialState;

    // CRITICAL: Bind all methods to preserve 'this' context when passed around
    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);

    try {
      this.createReduxStore(initialState);
      this.logger.debug('Redux adapter created successfully with bound methods');
    } catch (error) {
      this.logger.error('Failed to create Redux store in constructor:', error);
      throw error;
    }
  }

  private createReduxStore(initialState: TState): void {
    if (!createSlice || !configureStore) {
      throw new Error('Redux Toolkit functions not available');
    }

    const storedInitialState = this.initialState;

    const slice = createSlice({
      name: 'inputActions',
      initialState: initialState as any,
      reducers: {
        // The reducer returns a new state (computed by `applyAction`) rather
        // than mutating the immer draft. Immer accepts that pattern — when a
        // reducer returns a non-undefined value, immer uses it as the next
        // state directly.
        executeAction: (_state: any, reduxAction: { payload: Action }) => {
          return applyAction(_state, reduxAction.payload, storedInitialState);
        },
      },
    });

    if (!slice || !slice.reducer) {
      throw new Error('createSlice did not return a valid slice with reducer');
    }

    this.reduxStore = configureStore({
      reducer: slice.reducer,
      devTools: process.env.NODE_ENV !== 'production',
    });
  }

  getState(): TState {
    return this.reduxStore.getState();
  }

  subscribe(listener: (state: TState) => void): () => void {
    return this.reduxStore.subscribe(() => {
      listener(this.getState());
    });
  }

  dispatch(action: Action): void {
    if (action[0].startsWith('action/async')) {
      this.logger.warn(
        `ReduxAdapter received '${action[0]}' — async and machine actions are interpreted ` +
          `by the executor inside StoreProvider / useLocalActions, not the adapter's sync dispatch. ` +
          `From handlers, prefer FSM onEnter or action-level onSuccess/onError for cascade effects.`,
      );
      return;
    }

    this.reduxStore.dispatch({
      type: 'inputActions/executeAction',
      payload: action
    });
  }

}

/**
 * Create Redux store asynchronously (recommended for web apps)
 */
export const createReduxStore = async <TState = any>(initialState: TState): Promise<Store<TState>> => {
  const logger = createStoreLogger('createReduxStore');

  const success = await ensureReduxToolkitLoaded();
  if (!success) {
    throw new Error(
      'Failed to load @reduxjs/toolkit. Make sure it is installed: npm install @reduxjs/toolkit'
    );
  }

  return new ReduxAdapter(initialState);
};

/**
 * Create Redux store synchronously (only use if Redux Toolkit is already loaded)
 */
export const createReduxStoreSync = <TState = any>(initialState: TState): Store<TState> => {
  if (!isReduxToolkitAvailable()) {
    throw new Error(
      'Redux Toolkit not loaded. Use createReduxStore() (async) instead.'
    );
  }

  return new ReduxAdapter(initialState);
};
