import type { Action, Store } from '@input-actions/core';
import { applyAction, createStoreLogger } from '@input-actions/core';


// Dynamic import for Zustand (web-only)
let create: any = null;
let zustandLoaded = false;

// Load Zustand asynchronously
const loadZustand = async (): Promise<boolean> => {
  if (zustandLoaded) {
    console.log('Zustand already loaded');
    return true;
  }

  try {
    console.log('Loading Zustand...');
    const zustand = await import('zustand');
    console.log('Zustand import successful:', zustand);

    create = zustand.create;

    console.log('Zustand function assigned:', {
      create: typeof create
    });

    zustandLoaded = true;
    console.log('Zustand loaded successfully');
    return true;
  } catch (error) {
    console.error('Failed to load Zustand:', error);
    return false;
  }
};

// Initialize Zustand immediately
const initPromise = loadZustand();

/**
 * Check if Zustand is available
 */
export const isZustandAvailable = (): boolean => {
  return zustandLoaded && create;
};

/**
 * Ensure Zustand is loaded
 */
export const ensureZustandLoaded = async (): Promise<boolean> => {
  await initPromise;
  return isZustandAvailable();
};

/**
 * Zustand adapter for web applications
 * Uses ES6 dynamic imports for zustand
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

    if (!isZustandAvailable()) {
      this.logger.error('Zustand not available when creating adapter');
      throw new Error(
        'Zustand not loaded. Use createZustandStore() (async) to ensure proper initialization.'
      );
    }

    if (!create) {
      this.logger.error('Zustand create function not available');
      throw new Error(
        'Zustand create function not properly loaded.'
      );
    }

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
    this.logger.debug('Creating Zustand store with create function:', { create: !!create });

    if (!create) {
      throw new Error('Zustand create function not available');
    }

    try {
      this.logger.debug('Creating Zustand store with initial state:', initialState);

      this.zustandStore = create((set: any, get: any) => ({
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
    });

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
 * Create Zustand store asynchronously (recommended for web apps)
 */
export const createZustandStore = async <TState = any>(initialState: TState): Promise<Store<TState>> => {
  const logger = createStoreLogger('createZustandStore');
  logger.debug('createZustandStore called with initial state:', initialState);

  // Always ensure Zustand is loaded
  const success = await ensureZustandLoaded();
  if (!success) {
    throw new Error(
      'Failed to load zustand. Make sure it is installed: npm install zustand'
    );
  }

  // Double-check that create function is available
  if (!create) {
    logger.error('Zustand create function not available after loading');
    throw new Error('Zustand create function not available after loading');
  }

  logger.debug('Zustand confirmed loaded, creating adapter...');

  try {
    const adapter = new ZustandAdapter(initialState);
    logger.debug('Zustand adapter created successfully');
    return adapter;
  } catch (error) {
    logger.error('Failed to create Zustand adapter:', error);
    throw error;
  }
};

/**
 * Create Zustand store synchronously (only use if Zustand is already loaded)
 */
export const createZustandStoreSync = <TState = any>(initialState: TState): Store<TState> => {
  if (!isZustandAvailable()) {
    throw new Error(
      'Zustand not loaded. Use createZustandStore() (async) instead.'
    );
  }

  return new ZustandAdapter(initialState);
};
