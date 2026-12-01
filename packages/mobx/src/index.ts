/**
 * Store adapter for MobX: app state in an `observable.box`, readable from `autorun` and `reaction`.
 *
 * @packageDocumentation
 */
import { observable, reaction, runInAction } from 'mobx';
import type { Action, Store } from '@input-actions/core/adapter';
import { applyAction, createStoreLogger } from '@input-actions/core/adapter';

/** Options for `createMobxStore` and `createMobxStoreSync`. */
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
    this.initialState = initialState;
    this.box = options.box ?? observable.box(initialState, { deep: false });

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
    runInAction(() => this.box.set(next));
  }

  subscribe(listener: (state: TState) => void): () => void {
    // `reaction` returns a disposer. Fire on every change but not on initial
    // setup — matches the `Store<T>` subscription contract.
    return reaction(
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

/**
 * Construct a MobX-backed store synchronously. Suitable for SSR — call
 * from inside a render function or `useMemo` without awaiting.
 */
export const createMobxStoreSync = <TState = any>(
  initialState: TState,
  options?: MobxAdapterOptions,
): MobxAdapter<TState> => new MobxAdapter(initialState, options);

/**
 * Async wrapper retained for back-compat with consumers that awaited the
 * old dynamic-import based factory. Resolves immediately now.
 */
export const createMobxStore = async <TState = any>(
  initialState: TState,
  options?: MobxAdapterOptions,
): Promise<MobxAdapter<TState>> => new MobxAdapter(initialState, options);

/**
 * Always true — kept for back-compat. `mobx` is a static peer dep; if you
 * imported this module, it is available.
 */
export const isMobxAvailable = (): boolean => true;

/** Back-compat no-op. Resolves immediately. */
export const ensureMobxLoaded = async (): Promise<boolean> => true;
