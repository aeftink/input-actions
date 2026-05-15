import type { Action, Store } from '@input-actions/core';
import { applyAction, createStoreLogger } from '@input-actions/core';


// Dynamic import for Jotai (optional peerDep).
let jotaiAtom: any = null;
let jotaiCreateStore: any = null;
let jotaiLoaded = false;

const loadJotai = async (): Promise<boolean> => {
  if (jotaiLoaded) return true;
  try {
    const jotai = await import('jotai');
    jotaiAtom = jotai.atom;
    jotaiCreateStore = jotai.createStore;
    jotaiLoaded = true;
    return true;
  } catch (error) {
    return false;
  }
};

// Eagerly attempt to load — same pattern as Redux/Zustand adapters.
const initPromise = loadJotai();

export const isJotaiAvailable = (): boolean =>
  jotaiLoaded && !!jotaiAtom && !!jotaiCreateStore;

export const ensureJotaiLoaded = async (): Promise<boolean> => {
  await initPromise;
  return isJotaiAvailable();
};

/**
 * Jotai adapter — wraps the whole app state in a single root atom held in a
 * dedicated Jotai store. Treats Jotai as a transport layer: gives users who
 * want Jotai-ecosystem interop (devtools extensions, persistence add-ons,
 * sharing the store with other Jotai code) the action vocabulary they get
 * with the other adapters.
 *
 * This intentionally does NOT decompose user state into per-field atoms.
 * The action protocol is path-based — splitting paths into atoms would
 * require a redesign of the action model.
 */
export interface JotaiAdapterOptions {
  /**
   * An existing Jotai store to share. Defaults to a freshly-created one.
   *
   * Pass an external store to let other Jotai code (vanilla atoms via
   * `useAtom`, `atomWithStorage`, Jotai devtools, etc.) interoperate with
   * the action-driven state. Subscriptions stay coherent across both
   * surfaces because they're backed by the same store.
   */
  store?: any;
}

export class JotaiAdapter<TState = any> implements Store<TState> {
  private initialState: TState;
  private rootAtom: any;
  private jotaiStore: any;
  private listeners: Set<(state: TState) => void> = new Set();
  private logger = createStoreLogger('JotaiAdapter');

  constructor(initialState: TState, options: JotaiAdapterOptions = {}) {
    if (!isJotaiAvailable()) {
      throw new Error(
        'Jotai not loaded. Use createJotaiStore() (async) to ensure proper initialization.',
      );
    }

    this.initialState = initialState;
    this.rootAtom = jotaiAtom(initialState);
    this.jotaiStore = options.store ?? jotaiCreateStore();
    // createStore() returns an empty store — seed the atom with the initial
    // value so getState() returns it without first having to dispatch.
    this.jotaiStore.set(this.rootAtom, initialState);

    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);
  }

  getState(): TState {
    return this.jotaiStore.get(this.rootAtom);
  }

  subscribe(listener: (state: TState) => void): () => void {
    this.listeners.add(listener);

    // Bridge Jotai's subscription to ours so consumers get notified through
    // either path; useful when other Jotai code shares the store.
    const unsubscribeJotai = this.jotaiStore.sub(this.rootAtom, () => {
      listener(this.getState());
    });

    return () => {
      this.listeners.delete(listener);
      unsubscribeJotai();
    };
  }

  dispatch(action: Action): void {
    const [actionType] = action;
    if (
      actionType.startsWith('action/async') ||
      actionType.startsWith('machine/')
    ) {
      this.logger.warn(
        `JotaiAdapter received '${actionType}' — async and machine actions are interpreted ` +
          `by the executor inside StoreProvider / useLocalActions, not the adapter's sync dispatch. ` +
          `From handlers, prefer FSM onEnter or action-level onSuccess/onError for cascade effects.`,
      );
      return;
    }

    const current = this.getState();
    const next = applyAction(current, action, this.initialState);
    if (next === current) return; // no-op (unknown action)

    this.jotaiStore.set(this.rootAtom, next);

    // Jotai's own sub fires on `set` — our custom listeners do too, for
    // parity with the other adapters' listener notification path.
    this.listeners.forEach((listener) => {
      try {
        listener(next);
      } catch (error) {
        this.logger.error('Error in listener:', error);
      }
    });
  }
}

/**
 * Create a Jotai-backed store. Async because Jotai is loaded dynamically.
 *
 * Pass `{ store: externalJotaiStore }` to use an existing Jotai store —
 * useful when sharing with other Jotai code in the same app.
 */
export const createJotaiStore = async <TState = any>(
  initialState: TState,
  options?: JotaiAdapterOptions,
): Promise<Store<TState>> => {
  const ok = await ensureJotaiLoaded();
  if (!ok) {
    throw new Error(
      'Failed to load jotai. Make sure it is installed: npm install jotai',
    );
  }
  return new JotaiAdapter(initialState, options);
};

/**
 * Sync factory — only safe when Jotai has been loaded elsewhere already.
 */
export const createJotaiStoreSync = <TState = any>(
  initialState: TState,
  options?: JotaiAdapterOptions,
): Store<TState> => {
  if (!isJotaiAvailable()) {
    throw new Error(
      'Jotai not loaded. Use createJotaiStore() (async) instead.',
    );
  }
  return new JotaiAdapter(initialState, options);
};
