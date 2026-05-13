// src/store/adapters/ReduxAdapter.ts
import { Action } from '../../types';
import { createStoreLogger } from '../../utils/logger';
import { Store } from '../types';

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
    this.logger.debug('Creating Redux store with functions:', { createSlice: !!createSlice, configureStore: !!configureStore });

    if (!createSlice || !configureStore) {
      throw new Error('Redux Toolkit functions not available');
    }

    try {
      this.logger.debug('Creating slice with initial state:', initialState);

      // Store reference to initial state for reset operations
      const storedInitialState = this.initialState;
      const logger = this.logger;

      const slice = createSlice({
        name: 'inputActions',
        initialState,
        reducers: {
          // @ts-ignore
          executeAction: (state, reduxAction) => {
            const action = reduxAction.payload;
            logger.debug('Redux slice handling action:', action);

            // Handle the action directly in the reducer
            const [actionType] = action;

            switch (actionType) {
              case 'action/save': {
                const [, path, value] = action;
                setValueAtPath(state, path, value);
                break;
              }

              case 'action/toggle': {
                const [, path] = action;
                const currentValue = getValueAtPath(state, path);
                setValueAtPath(state, path, !currentValue);
                break;
              }

              case 'action/increment': {
                const [, path, amount = 1] = action;
                const currentValue = getValueAtPath(state, path) || 0;
                setValueAtPath(state, path, currentValue + amount);
                break;
              }

              case 'action/decrement': {
                const [, path, amount = 1] = action;
                const currentValue = getValueAtPath(state, path) || 0;
                setValueAtPath(state, path, currentValue - amount);
                break;
              }

              case 'action/push': {
                const [, path, item] = action;
                const currentArray = getValueAtPath(state, path) || [];
                setValueAtPath(state, path, [...currentArray, item]);
                break;
              }

              case 'action/remove': {
                const [, path, item] = action;
                const currentArray = getValueAtPath(state, path) || [];
                const filtered = currentArray.filter((x: any) => x !== item);
                setValueAtPath(state, path, filtered);
                break;
              }

              case 'action/merge': {
                const [, path, obj] = action;
                const currentValue = getValueAtPath(state, path) || {};
                setValueAtPath(state, path, { ...currentValue, ...obj });
                break;
              }

              case 'action/reset': {
                const [, path] = action;
                if (path) {
                  setValueAtPath(state, path, getValueAtPath(storedInitialState, path));
                } else {
                  // For full state reset, replace all properties
                  Object.keys(state).forEach(key => delete state[key]);
                  Object.assign(state, storedInitialState);
                }
                break;
              }

              case 'action/batch': {
                const [, actions] = action;
                // @ts-ignore
                actions.forEach((nestedAction) => {
                  // Recursively handle nested actions by calling this reducer again
                  slice.caseReducers.executeAction(state, { payload: nestedAction, type: 'executeAction' });
                });
                break;
              }

              default:
                logger.warn(`Unknown action type: ${actionType}`);
            }
          }
        }
      });

      // Local helper functions (not class methods)
      // @ts-ignore
      function setValueAtPath(state: any, path: string[], value: any): void {
        let current = state;
        for (let i = 0; i < path.length - 1; i++) {
          const key = path[i];
          if (current[key] === undefined || current[key] === null) {
            current[key] = {};
          }
          current = current[key];
        }
        current[path[path.length - 1]] = value;
      }

      // @ts-ignore
      function getValueAtPath(state: any, path: string[]): any {
        try {
          return path.reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : undefined;
          }, state);
        } catch (error) {
          logger.warn('Error getting value at path:', path, error);
          return undefined;
        }
      }

      this.logger.debug('Redux slice created:', slice);
      this.logger.debug('Slice reducer:', slice.reducer);

      if (!slice || !slice.reducer) {
        throw new Error('createSlice did not return a valid slice with reducer');
      }

      this.reduxStore = configureStore({
        reducer: slice.reducer,
        devTools: process.env.NODE_ENV !== 'production'
      });

      this.logger.debug('Redux store created successfully');
    } catch (error) {
      this.logger.error('Error in createReduxStore:', error);
      throw error;
    }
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
      this.logger.warn('Async actions should be handled by useLocalActions');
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
