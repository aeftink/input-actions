import type { Action, Store } from '@input-actions/core';
import { applyAction, createStoreLogger } from '@input-actions/core';

// Dynamic import for MobX (optional peerDep).
let observableBoxFn: any = null;
let runInActionFn: any = null;
let reactionFn: any = null;
let mobxLoaded = false;

const loadMobx = async (): Promise<boolean> => {
  if (mobxLoaded) return true;
  try {
    const mobx = await import('mobx');
    observableBoxFn = mobx.observable.box;
    runInActionFn = mobx.runInAction;
    reactionFn = mobx.reaction;
    mobxLoaded = true;
    return true;
  } catch (error) {
    return false;
  }
};

const initPromise = loadMobx();

export const isMobxAvailable = (): boolean =>
  mobxLoaded && !!observableBoxFn && !!runInActionFn && !!reactionFn;

export const ensureMobxLoaded = async (): Promise<boolean> => {
  await initPromise;
  return isMobxAvailable();
};

export interface MobxAdapterOptions {
  /**
   * An existing MobX `observable.box` to share. Defaults to a freshly-
   * created one. Pass an external box to let other MobX code (custom
   * `reaction`s, `autorun`s, mobx-react `observer` components) interoperate
   * with the action-driven state — same box, two surfaces.
   */
  box?: any;
}

/**
 * MobX adapter — wraps state in an `observable.box`. Dispatched actions are
 * applied via `applyAction` and committed inside `runInAction` so MobX's
 * strict-mode (`enforceActions: 'always'`) is respected by default.
 *
 * The box uses `{ deep: false }` because state replacement is immutable
 * (whole-reference swap on every dispatch); deep observability would fight
 * the immutable model.
 *
 * `getBox()` exposes the underlying `IObservableValue<TState>` so consumers
 * can attach MobX-native primitives — `autorun`, `reaction`, `computed`,
 * mobx-react `observer` — on the same backing observable that drives
 * `useStore` / `useDispatch` from `@input-actions/core`.
 */
export class MobxAdapter<TState = any> implements Store<TState> {
  private initialState: TState;
  private box: any;
  private logger = createStoreLogger('MobxAdapter');

  constructor(initialState: TState, options: MobxAdapterOptions = {}) {
    if (!isMobxAvailable()) {
      throw new Error(
        'mobx not loaded. Use createMobxStore() (async) to ensure proper initialization.',
      );
    }

    this.initialState = initialState;
    this.box = options.box ?? observableBoxFn(initialState, { deep: false });

    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);
  }

  getState(): TState {
    return this.box.get();
  }

  dispatch(action: Action): void {
    const [actionType] = action;
    if (
      actionType.startsWith('action/async') ||
      actionType.startsWith('machine/')
    ) {
      this.logger.warn(
        `MobxAdapter received '${actionType}' — async and machine actions are interpreted ` +
          `by the executor inside StoreProvider / useLocalActions, not the adapter's sync dispatch. ` +
          `From handlers, prefer FSM onEnter or action-level onSuccess/onError for cascade effects.`,
      );
      return;
    }

    const current = this.box.get();
    const next = applyAction(current, action, this.initialState);
    if (next === current) return; // no-op (unknown action)
    runInActionFn(() => this.box.set(next));
  }

  subscribe(listener: (state: TState) => void): () => void {
    // `reaction` returns a disposer. Fire on every change but not on initial
    // setup — matches the `Store<T>` subscription contract.
    return reactionFn(
      () => this.box.get(),
      (newState: TState) => listener(newState),
      { fireImmediately: false },
    );
  }

  /**
   * Adapter-specific extension: the underlying MobX `observable.box`.
   * Use it with `autorun(() => log(box.get()))`, `reaction(() => box.get(), fn)`,
   * `computed(() => derive(box.get()))`, mobx-react `observer`, etc. — all of
   * which run on the same backing observable as the action-driven state.
   */
  getBox(): any {
    return this.box;
  }
}

export const createMobxStore = async <TState = any>(
  initialState: TState,
  options?: MobxAdapterOptions,
): Promise<MobxAdapter<TState>> => {
  const ok = await ensureMobxLoaded();
  if (!ok) {
    throw new Error(
      'Failed to load mobx. Make sure it is installed: npm install mobx',
    );
  }
  return new MobxAdapter(initialState, options);
};

export const createMobxStoreSync = <TState = any>(
  initialState: TState,
  options?: MobxAdapterOptions,
): MobxAdapter<TState> => {
  if (!isMobxAvailable()) {
    throw new Error('mobx not loaded. Use createMobxStore() (async) instead.');
  }
  return new MobxAdapter(initialState, options);
};
