import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";
import { executeActions } from "../core/executeActions";
import {
  ASYNC_STATE_KEY,
  createAsyncExecutor,
  createAsyncExecutorRefs,
  disposeAsyncExecutorRefs,
  getAsyncOpFromState,
} from "../core/asyncExecutor";
import {
  Action,
  AsyncHandlers,
  AsyncOperation,
  MachineExecutionContext,
  StateMachineDefinition,
  StateMachineValidator,
} from "../types";
import { Store, StoreContext } from "./types";

interface EnhancedStoreContext<TState = any> extends StoreContext<TState> {
  asyncHandlers: AsyncHandlers;
  machineContext: MachineExecutionContext;
  dispatch: (action: Action) => void;
}

const StoreReactContext = createContext<EnhancedStoreContext | null>(null);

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
  children: React.ReactNode;
}> = ({ store, asyncHandlers = {}, stateMachines = [], children }) => {
  const refsRef = useRef(createAsyncExecutorRefs());
  const retryTracker = useRef<Map<string, number>>(new Map());
  const delayedActions = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // Forward-ref so the executor and machine context can re-enter dispatch
  // for follow-up actions without circular deps.
  const dispatchRef = useRef<(action: Action) => void>(() => {});

  const fsmValidator = useMemo(
    () =>
      stateMachines.length > 0
        ? new StateMachineValidator(stateMachines)
        : undefined,
    [stateMachines],
  );

  const machineContext: MachineExecutionContext = useMemo(
    () => ({
      fsmValidator,
      getCurrentState: store.getState,
      retryTracker: retryTracker.current,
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
      if (action[0].startsWith("action/async")) {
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

  const contextValue: EnhancedStoreContext = useMemo(
    () => ({
      store,
      asyncHandlers,
      machineContext,
      dispatch,
    }),
    [store, asyncHandlers, machineContext, dispatch],
  );

  return (
    <StoreReactContext.Provider value={contextValue}>
      {children}
    </StoreReactContext.Provider>
  );
};

/**
 * Hook to access the current state.
 */
export const useStore = <TState = any,>(): TState => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useStore must be used within a StoreProvider");
  }

  return useSyncExternalStore(
    context.store.subscribe,
    context.store.getState,
    context.store.getState,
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
    (actions: Action[] | undefined, event?: React.SyntheticEvent) => {
      return executeActions(actions, dispatch, event, machineContext);
    },
    [dispatch, machineContext],
  );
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

  const state = useStore<any>();
  const dispatch = context.dispatch;
  const asyncOps: Record<string, AsyncOperation> =
    state?.[ASYNC_STATE_KEY] || {};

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
    asyncOps,
    isLoading: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.status === "loading",
    hasError: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.status === "error",
    getError: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.error,
    getData: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.data,
    getAsyncOp: (operationId: string) =>
      getAsyncOpFromState(state, operationId),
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

  const state = useStore<any>();
  const dispatch = context.dispatch;
  const op = getAsyncOpFromState(state, operationId);

  const clear = useCallback(() => {
    dispatch(['action/save', [ASYNC_STATE_KEY, operationId], undefined]);
  }, [dispatch, operationId]);

  useEffect(() => {
    if (!clearOnUnmount) return;
    return () => {
      dispatch(['action/save', [ASYNC_STATE_KEY, operationId], undefined]);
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
 * Hook to access machine state and utilities.
 */
export const useStateMachine = (machineName: string) => {
  const context = useContext(StoreReactContext);
  const state = useStore<any>();

  if (!context) {
    throw new Error("useStateMachine must be used within a StoreProvider");
  }

  const { fsmValidator } = context.machineContext;
  const currentMode = state[machineName]?.mode;

  if (!fsmValidator) {
    console.warn(
      `useStateMachine(${machineName}): No FSM validator available. Add stateMachines to StoreProvider.`,
    );
    return {
      currentMode,
      allowedTransitions: [],
      canTransitionTo: () => false,
      validateTransition: () => ({
        allowed: false,
        error: "No FSM validator",
        newMode: currentMode,
      }),
    };
  }

  return {
    currentMode,
    allowedTransitions:
      fsmValidator.getAllowedTransitions?.(machineName, currentMode) || [],
    canTransitionTo: (targetMode: string) =>
      fsmValidator.canTransition?.(
        machineName,
        state,
        currentMode,
        targetMode,
      ) || false,
    validateTransition: (targetMode: string) =>
      fsmValidator.validateTransition(
        machineName,
        state,
        currentMode,
        targetMode,
      ),
  };
};
