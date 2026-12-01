'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector";
import { executeActions } from "../core/executeActions.js";
import { applyAction } from "./applyAction.js";
import { useShallowStable } from "../hooks/useShallowStable.js";
import {
  ASYNC_STATE_KEY,
  createAsyncExecutor,
  createAsyncExecutorRefs,
  disposeAsyncExecutorRefs,
} from "../core/asyncExecutor.js";
import {
  Action,
  AsyncHandlers,
  AsyncOperation,
  BindingsRecord,
  MachineExecutionContext,
  StateMachineDefinition,
  StateMachineValidator,
} from "../types.js";
import {
  buildBoundHandlers,
  isMachineRooted,
  reportBindings,
  type BoundActionsFn,
  type RegisteredBindings,
} from "../bindings.js";
import { Store, StoreContext } from "./types.js";
import { createComponentLogger } from "../utils/logger.js";
import { machineView, type MachineView } from "../core/machineView.js";
import { shallowEqual } from "../utils/shallowEqual.js";

const log = createComponentLogger("StoreProvider");

const EMPTY_HANDLERS: AsyncHandlers = {};
const EMPTY_MACHINES: StateMachineDefinition[] = [];
const EMPTY_BINDINGS: BindingsRecord = {};

// Misconfiguration warnings fire once per machine name, not every render.

interface EnhancedStoreContext<TState = any> extends StoreContext<TState> {
  asyncHandlers: AsyncHandlers;
  machineContext: MachineExecutionContext;
  bindings: BindingsRecord;
  dispatch: (action: Action) => void;
}

const StoreReactContext = createContext<EnhancedStoreContext | null>(null);

/** True for actions the adapter's reducer can apply (no executor needed). */
function isPureSync(action: Action): boolean {
  if (action[0] === "action/batch") return action[1].every(isPureSync);
  return !action[0].startsWith("action/async") && !action[0].startsWith("machine/");
}

/**
 * Global `action/batch`. The adapter reducer (`applyAction`) only knows sync
 * actions, so handing it a batch containing async or machine members would
 * silently drop them — local re-dispatches members and runs them. To match
 * local semantics without losing the single-notification commit:
 *
 *   - consecutive pure-sync members are grouped into one sub-batch and
 *     committed via the adapter in a single update;
 *   - every other member re-enters full dispatch, in order, so a machine
 *     transition sees the sync writes that precede it (and not the ones
 *     after it).
 */
function dispatchBatch(
  actions: Action[],
  commitSync: (action: Action) => void,
  dispatch: (action: Action) => void,
): void {
  let run: Action[] = [];
  const flush = () => {
    if (run.length === 0) return;
    commitSync(run.length === 1 ? run[0] : ["action/batch", run]);
    run = [];
  };
  for (const member of actions) {
    if (isPureSync(member)) {
      run.push(member);
    } else {
      flush();
      dispatch(member);
    }
  }
  flush();
}

/**
 * StoreProvider with async + machine action support.
 *
 * Async operation state lives in the store at the reserved `_async` key,
 * routed through the same dispatch path as user state. `useAsyncOperations`
 * is a thin selector over `useStore`.
 */
export const StoreProvider: React.FC<{
  store: Store;
  asyncHandlers?: AsyncHandlers;
  stateMachines?: StateMachineDefinition[];
  bindings?: BindingsRecord;
  children: React.ReactNode;
}> = ({
  store,
  asyncHandlers: asyncHandlersProp = EMPTY_HANDLERS,
  stateMachines: stateMachinesProp = EMPTY_MACHINES,
  bindings: bindingsProp = EMPTY_BINDINGS,
  children,
}) => {
  const bindings = useShallowStable(bindingsProp);
  const refsRef = useRef(createAsyncExecutorRefs());
  const retryTracker = useRef<Map<string, number>>(new Map());
  const modeEpochs = useRef<Map<string, number>>(new Map());
  const delayedActions = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // Forward-ref so the executor and machine context can re-enter dispatch
  // for follow-up actions without circular deps.
  const dispatchRef = useRef<(action: Action) => void>(() => {});

  // Inline props (`stateMachines={[a, b]}`, a `= {}` default) are new every
  // render; keep the previous value while it's shallow-equal so the
  // validator, executor, context and bound handlers aren't rebuilt.
  const machines = useShallowStable(stateMachinesProp);
  const asyncHandlers = useShallowStable(asyncHandlersProp);

  const fsmValidator = useMemo(
    () =>
      machines.length > 0 ? new StateMachineValidator(machines) : undefined,
    [machines],
  );

  const machineContext: MachineExecutionContext = useMemo(
    () => ({
      fsmValidator,
      getCurrentState: store.getState,
      retryTracker: retryTracker.current,
      modeEpochs: modeEpochs.current,
      // The store doesn't expose its initial state, so a projected
      // `action/reset` is a no-op (the current value stands in for it).
      projectAction: (s: any, a: Action) => applyAction(s, a, s),
      scheduleCallback: (fn: () => void, delayMs: number) => {
        const timeoutId = setTimeout(() => {
          delayedActions.current.delete(timeoutId);
          fn();
        }, delayMs);
        delayedActions.current.add(timeoutId);
      },
      scheduleDelayedAction: (action: Action, delayMs: number) => {
        const timeoutId = setTimeout(() => {
          delayedActions.current.delete(timeoutId);
          dispatchRef.current(action);
        }, delayMs);
        delayedActions.current.add(timeoutId);
      },
    }),
    [fsmValidator, store],
  );

  const executor = useMemo(
    () =>
      createAsyncExecutor(
        {
          dispatch: (a) => dispatchRef.current(a),
          getState: store.getState,
          asyncHandlers,
        },
        refsRef.current,
      ),
    [store, asyncHandlers],
  );

  const dispatch = useCallback(
    (action: Action) => {
      if (action[0] === "action/batch") {
        dispatchBatch(action[1], store.dispatch, dispatchRef.current);
      } else if (action[0].startsWith("action/async")) {
        executor(action);
      } else if (action[0].startsWith("machine/")) {
        executeActions(
          [action],
          dispatchRef.current,
          undefined,
          machineContext,
        );
      } else {
        store.dispatch(action);
      }
    },
    [store, executor, machineContext],
  );

  dispatchRef.current = dispatch;

  // Cleanup on unmount: abort in-flight requests, clear timers.
  useEffect(() => {
    const refs = refsRef.current;
    const timers = delayedActions.current;
    return () => {
      disposeAsyncExecutorRefs(refs);
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  // Machine-rooted bindings name machine states as strings; flag typos
  // that would otherwise just yield no handlers (#13).
  useEffect(() => {
    reportBindings(bindings, fsmValidator, log);
  }, [bindings, fsmValidator]);

  const contextValue: EnhancedStoreContext = useMemo(
    () => ({
      store,
      asyncHandlers,
      machineContext,
      bindings,
      dispatch,
    }),
    [store, asyncHandlers, machineContext, bindings, dispatch],
  );

  return (
    <StoreReactContext.Provider value={contextValue}>
      {children}
    </StoreReactContext.Provider>
  );
};

const identitySelector = <T,>(s: T): T => s;

/**
 * Subscribe to store state. With no selector, behaves like
 * `useSyncExternalStore(getState)` — re-renders on every store change.
 * With a selector, re-renders only when the selected slice changes by
 * `isEqual` (defaults to `Object.is`, matching `useSelector` from
 * react-redux).
 *
 * ```ts
 * const state = useStore<AppState>();                       // full state
 * const name = useStore<AppState, string>(s => s.user.name); // narrowed
 * const items = useStore(s => s.cart.items, shallowEqual);   // custom equality
 * ```
 */
export const useStore = <TState = any, Selected = TState>(
  selector?: (state: TState) => Selected,
  isEqual?: (a: Selected, b: Selected) => boolean,
): Selected => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useStore must be used within a StoreProvider");
  }

  return useSyncExternalStoreWithSelector<TState, Selected>(
    context.store.subscribe,
    context.store.getState,
    context.store.getState,
    selector ?? (identitySelector as (state: TState) => Selected),
    isEqual,
  );
};

/**
 * Hook returning a dispatch fn that handles sync, async, and machine actions.
 */
export const useDispatch = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useDispatch must be used within a StoreProvider");
  }
  return context.dispatch;
};

/**
 * Hook returning a function to run an array of actions with optional event.
 */
export const useExecuteActions = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useExecuteActions must be used within a StoreProvider");
  }

  const dispatch = context.dispatch;
  const machineContext = context.machineContext;

  return useCallback(
    (
      actions: Action[] | undefined,
      event?: React.SyntheticEvent,
      args?: readonly unknown[],
    ) => {
      return executeActions(actions, dispatch, event, machineContext, args);
    },
    [dispatch, machineContext],
  );
};

/**
 * The canonical dispatch API for event handlers. Accepts either a single
 * action tuple or an array of tuples and returns a React event handler that
 * fires them through the shared executor (event placeholders, async, machine
 * actions all flow through unchanged).
 *
 * ```tsx
 * const actions = useActions();
 * // single action — argument is the tuple
 * <input onChange={actions(['action/save', ['name'], 'event/target.value'])} />
 * // multiple actions — argument is an array of tuples
 * <button onClick={actions([
 *   ['event/preventDefault'],
 *   ['action/async-prevent', 'submit', 'submit'],
 * ])} />
 * ```
 *
 * The discriminator is the first element: a string means "single action,"
 * an array means "list of actions." See ADR 0023.
 *
 * For state-derived payloads or conditional dispatch, fall back to
 * `useDispatch` + an inline closure, or register a factory binding.
 */
export const useActions = () => {
  const execute = useExecuteActions();
  // Handlers accept any call arguments: the first is the event for DOM
  // placeholders, and all of them are readable via `event/arg(.N)`.
  return (input: Action | Action[]) =>
    (...args: any[]): void => {
      // `[]` is an empty list, not a malformed tuple: it does nothing.
      const list: Action[] =
        input.length === 0 || Array.isArray(input[0])
        ? (input as Action[])
        : [input as Action];
      execute(list, args[0], args);
    };
};

/**
 * Hook to access async operation state across all ops. Reads from
 * `state[_async]` so it subscribes to the same store everything else does.
 *
 * For single-op components, prefer `useAsyncOperation(opId)` — narrower
 * read API and automatic unmount cleanup.
 */
export const useAsyncOperations = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useAsyncOperations must be used within a StoreProvider");
  }

  // Subscribe only to the `_async` slice — unrelated state changes don't
  // re-render observers of async ops.
  const asyncOps = useStore<any, Record<string, AsyncOperation> | undefined>(
    (state) => state?.[ASYNC_STATE_KEY],
  );
  const dispatch = context.dispatch;

  const clear = useCallback(
    (operationId: string) => {
      dispatch(['action/save', [ASYNC_STATE_KEY, operationId], undefined]);
    },
    [dispatch],
  );

  const clearAll = useCallback(() => {
    dispatch(['action/save', [ASYNC_STATE_KEY], {}]);
  }, [dispatch]);

  return {
    asyncOps: asyncOps ?? {},
    isLoading: (operationId: string) =>
      asyncOps?.[operationId]?.status === "loading",
    hasError: (operationId: string) =>
      asyncOps?.[operationId]?.status === "error",
    getError: (operationId: string) => asyncOps?.[operationId]?.error,
    getData: (operationId: string) => asyncOps?.[operationId]?.data,
    getAsyncOp: (operationId: string) => asyncOps?.[operationId],
    clear,
    clearAll,
  };
};

/**
 * Hook scoped to a single async operation. Spreads the AsyncOperation record
 * onto the returned object and adds derived `isLoading` / `hasError` booleans.
 *
 * By default, the slot is cleared when the component unmounts — `_async` is
 * request lifecycle metadata, not data cache. If multiple components watch
 * the same op (e.g., a header spinner + a content body), pass
 * `{ clearOnUnmount: false }` on all but one to keep the record alive.
 */
export const useAsyncOperation = (
  operationId: string,
  options: { clearOnUnmount?: boolean } = {},
) => {
  const { clearOnUnmount = true } = options;
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useAsyncOperation must be used within a StoreProvider");
  }

  // Subscribe only to this op's slot — changes to siblings or unrelated
  // state don't re-render.
  const op = useStore<any, AsyncOperation | undefined>(
    (state) => state?.[ASYNC_STATE_KEY]?.[operationId],
  );
  const dispatch = context.dispatch;

  const clear = useCallback(() => {
    dispatch(['action/delete', [ASYNC_STATE_KEY, operationId]]);
  }, [dispatch, operationId]);

  useEffect(() => {
    if (!clearOnUnmount) return;
    return () => {
      dispatch(['action/delete', [ASYNC_STATE_KEY, operationId]]);
    };
  }, [clearOnUnmount, dispatch, operationId]);

  return {
    id: op?.id,
    status: op?.status,
    data: op?.data,
    error: op?.error,
    startTime: op?.startTime,
    endTime: op?.endTime,
    strategy: op?.strategy,
    isLoading: op?.status === 'loading',
    hasError: op?.status === 'error',
    clear,
  };
};

/**
 * Resolve a binding id to a `{ eventName: handler }` object. Static bindings
 * ignore `params`; factory bindings receive it. Components freely mix this
 * with inline dispatch — both route through the same `executeActions` path.
 *
 * Returns an empty object (with a console warning) when the id has no entry,
 * so consumers can spread the result unconditionally without crashing UI.
 *
 * Ids, params and handler signatures are typed once the app registers its
 * record via `interface Register { bindings: typeof appBindings }` (ADR 0026).
 */
export const useBoundActions: BoundActionsFn<RegisteredBindings> = ((
  id: string,
  params?: unknown,
) => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useBoundActions must be used within a StoreProvider");
  }
  const execute = useExecuteActions();
  const entry = context.bindings[id];

  // Machine-rooted entries (ADR 0022) gate handlers on the current machine
  // mode. Subscribe via useStore so the returned handler set re-renders when
  // the machine transitions. Flat entries select undefined (no-op selector).
  const machineName =
    entry && isMachineRooted(entry) ? entry.machine : undefined;
  const validator = context.machineContext.fsmValidator;
  const currentMode = useStore<any, string | undefined>((state) =>
    machineName
      ? (validator?.getMode(machineName, state) ?? state?.[machineName]?.mode)
      : undefined,
  );

  // Inline params (`useBoundActions('row', { id })`) are a fresh object every
  // render. Keep the previous one while it's shallow-equal so the handler set
  // (and memoized children receiving it) stays stable.
  const stableParams = useShallowStable(params);

  return useMemo(() => {
    if (!entry) {
      log.warn(`useBoundActions: no binding registered for id "${id}"`);
      return {};
    }
    return buildBoundHandlers(entry, stableParams, execute, currentMode);
  }, [entry, stableParams, execute, id, currentMode]);
}) as BoundActionsFn<RegisteredBindings>;

/**
 * A machine's current mode, last error and transition checks. Re-renders
 * only when that machine's slice of state changes.
 *
 * Takes one machine by name; to choose machines at render time (a list, or
 * a name that depends on props), use {@link useMachines}.
 */
export const useStateMachine = (machineName: string): MachineView => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useStateMachine must be used within a StoreProvider");
  }
  // Subscribe only to this machine's slice. Invariants may read any part of
  // state; the view's methods read it from the store when called.
  const slice = useStore<any, any>((state) => state[machineName]);
  return machineView(
    context.machineContext.fsmValidator,
    machineName,
    { [machineName]: slice },
    context.store.getState,
    'useStateMachine',
  );
};

/**
 * `getMachine(name)` for any configured machine, the global counterpart of
 * `useLocalActions().getMachine`. Unlike {@link useStateMachine} it can be
 * called in loops, conditions and handlers. Re-renders when any configured
 * machine's slice changes.
 *
 * @beta Added in 0.2; the subscription scope may narrow.
 */
export const useMachines = (): { getMachine: (machineName: string) => MachineView } => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useMachines must be used within a StoreProvider");
  }
  const { fsmValidator } = context.machineContext;
  const names = fsmValidator?.getMachineNames() ?? [];
  const slices = useStore<any, Record<string, unknown>>(
    (state) => Object.fromEntries(names.map((n) => [n, state[n]])),
    shallowEqual,
  );
  const { store } = context;
  return useMemo(
    () => ({
      getMachine: (machineName: string) =>
        machineView(
          fsmValidator,
          machineName,
          // A name outside the configured set isn't subscribed; read it now.
          machineName in slices ? slices : store.getState(),
          store.getState,
          'useMachines',
        ),
    }),
    [fsmValidator, slices, store],
  );
};
