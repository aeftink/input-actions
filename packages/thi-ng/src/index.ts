/**
 * Store adapter for `@thi.ng/atom`, with optional undo and redo through `History`.
 *
 * @packageDocumentation
 */
import { Atom, History } from '@thi.ng/atom';
import type { Action, Store } from '@input-actions/core/adapter';
import { applyAction, createStoreLogger } from '@input-actions/core/adapter';

/** Options for `createThingStore` and `createThingStoreSync`. */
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
 * Returned by `createThingStoreSync` / `createThingStore` as the concrete adapter type so consumers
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
    this.initialState = initialState;
    this.atom = options.atom ?? new Atom(initialState);

    if (options.history) {
      const cfg = typeof options.history === 'object' ? options.history : {};
      this.history = new History(this.atom, cfg.maxLen ?? 100);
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

  /**
   * Empty the undo and redo stacks. State is unchanged, so subscribers are
   * not notified: a component showing `canUndo()` / `canRedo()` has to
   * re-render itself after calling this.
   */
  clearHistory(): void {
    this.history?.clear();
  }
}

/**
 * Construct a thi.ng/atom-backed store synchronously. Suitable for SSR —
 * call from inside a render function or `useMemo` without awaiting.
 *
 * Returns the concrete `ThingAdapter<TState>` so consumers retain access to
 * `undo` / `redo` / `canUndo` / `canRedo` / `clearHistory`. `StoreProvider`
 * accepts it since `ThingAdapter` implements `Store<TState>`.
 */
export const createThingStoreSync = <TState = any>(
  initialState: TState,
  options?: ThingAdapterOptions,
): ThingAdapter<TState> => new ThingAdapter(initialState, options);

/**
 * Async wrapper retained for back-compat with consumers that awaited the
 * old dynamic-import based factory. Resolves immediately now.
 */
export const createThingStore = async <TState = any>(
  initialState: TState,
  options?: ThingAdapterOptions,
): Promise<ThingAdapter<TState>> => new ThingAdapter(initialState, options);

/**
 * Always true — kept for back-compat. `@thi.ng/atom` is a static peer dep;
 * if you imported this module, it is available.
 */
export const isThingAtomAvailable = (): boolean => true;

/** Back-compat no-op. Resolves immediately. */
export const ensureThingAtomLoaded = async (): Promise<boolean> => true;
