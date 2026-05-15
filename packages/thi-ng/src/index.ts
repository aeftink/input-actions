import type { Action, Store } from '@input-actions/core';
import { applyAction, createStoreLogger } from '@input-actions/core';


// Dynamic import for @thi.ng/atom (optional peerDep).
let AtomCtor: any = null;
let HistoryCtor: any = null;
let thingLoaded = false;

const loadThingAtom = async (): Promise<boolean> => {
  if (thingLoaded) return true;
  try {
    const mod = await import('@thi.ng/atom');
    AtomCtor = mod.Atom;
    HistoryCtor = mod.History;
    thingLoaded = true;
    return true;
  } catch (error) {
    return false;
  }
};

const initPromise = loadThingAtom();

export const isThingAtomAvailable = (): boolean =>
  thingLoaded && !!AtomCtor && !!HistoryCtor;

export const ensureThingAtomLoaded = async (): Promise<boolean> => {
  await initPromise;
  return isThingAtomAvailable();
};

export interface ThingAdapterOptions {
  /**
   * Use an existing `Atom<T>` instead of creating one. Lets vanilla thi.ng
   * code (cursors, views, additional watches) interoperate with the
   * action-driven state — same store, two surfaces.
   */
  atom?: any;
  /**
   * Wrap the atom in `History` for undo/redo. Pass `true` for default
   * settings or an object with `maxLen` to customize the undo-stack depth.
   * When enabled, every dispatched action becomes an undoable step.
   */
  history?: boolean | { maxLen?: number };
}

/**
 * thi.ng/atom adapter — backs state with `@thi.ng/atom`'s `Atom<T>`. When
 * `options.history` is set, the atom is wrapped in `History` and the
 * adapter exposes `undo` / `redo` / `canUndo` / `canRedo` / `clearHistory`.
 *
 * Returned by `createThingStore` as the concrete adapter type so consumers
 * can access undo/redo without a cast. Still implements `Store<T>` — works
 * anywhere the other adapters do.
 */
export class ThingAdapter<TState = any> implements Store<TState> {
  private initialState: TState;
  private atom: any;
  private history: any;
  private watchCounter = 0;
  private logger = createStoreLogger('ThingAdapter');

  constructor(initialState: TState, options: ThingAdapterOptions = {}) {
    if (!isThingAtomAvailable()) {
      throw new Error(
        '@thi.ng/atom not loaded. Use createThingStore() (async) to ensure proper initialization.',
      );
    }

    this.initialState = initialState;
    this.atom = options.atom ?? new AtomCtor(initialState);

    if (options.history) {
      const cfg = typeof options.history === 'object' ? options.history : {};
      this.history = new HistoryCtor(this.atom, cfg.maxLen ?? 100);
    }

    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);
  }

  // History (when present) wraps the atom and intercepts swap/reset to
  // record snapshots. Routing through `target` rather than `atom` directly
  // ensures history records every action.
  private get target(): any {
    return this.history ?? this.atom;
  }

  getState(): TState {
    return this.target.deref();
  }

  dispatch(action: Action): void {
    const [actionType] = action;
    if (
      actionType.startsWith('action/async') ||
      actionType.startsWith('machine/')
    ) {
      this.logger.warn(
        `ThingAdapter received '${actionType}' — async and machine actions are interpreted ` +
          `by the executor inside StoreProvider / useLocalActions, not the adapter's sync dispatch. ` +
          `From handlers, prefer FSM onEnter or action-level onSuccess/onError for cascade effects.`,
      );
      return;
    }

    this.target.swap((state: TState) =>
      applyAction(state, action, this.initialState),
    );
  }

  subscribe(listener: (state: TState) => void): () => void {
    // thi.ng watches are keyed by string ID. Generate one per subscription
    // and remove by ID on cleanup.
    const id = `input-actions-${++this.watchCounter}`;
    this.target.addWatch(
      id,
      (_id: string, _prev: TState, curr: TState) => listener(curr),
    );
    return () => {
      this.target.removeWatch(id);
    };
  }

  /* ---------- History extensions — no-op when history isn't enabled ---------- */

  undo(): TState | undefined {
    return this.history?.undo();
  }

  redo(): TState | undefined {
    return this.history?.redo();
  }

  canUndo(): boolean {
    return this.history?.canUndo() ?? false;
  }

  canRedo(): boolean {
    return this.history?.canRedo() ?? false;
  }

  clearHistory(): void {
    this.history?.clear();
  }
}

/**
 * Create a thi.ng/atom-backed store. Async because @thi.ng/atom is loaded
 * dynamically.
 *
 * Returns the concrete `ThingAdapter<TState>` so consumers retain access to
 * `undo` / `redo` / `canUndo` / `canRedo` / `clearHistory`. `StoreProvider`
 * accepts it since `ThingAdapter` implements `Store<TState>`.
 */
export const createThingStore = async <TState = any>(
  initialState: TState,
  options?: ThingAdapterOptions,
): Promise<ThingAdapter<TState>> => {
  const ok = await ensureThingAtomLoaded();
  if (!ok) {
    throw new Error(
      'Failed to load @thi.ng/atom. Make sure it is installed: npm install @thi.ng/atom',
    );
  }
  return new ThingAdapter(initialState, options);
};

/**
 * Sync factory — only safe when @thi.ng/atom has been loaded elsewhere.
 */
export const createThingStoreSync = <TState = any>(
  initialState: TState,
  options?: ThingAdapterOptions,
): ThingAdapter<TState> => {
  if (!isThingAtomAvailable()) {
    throw new Error(
      '@thi.ng/atom not loaded. Use createThingStore() (async) instead.',
    );
  }
  return new ThingAdapter(initialState, options);
};
