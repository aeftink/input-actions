import React, {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  useRef,
  useState,
  useEffect,
} from "react";
import { executeActions } from "../core/executeActions";
import {
  Action,
  AsyncHandlers,
  AsyncOperation,
  MachineExecutionContext,
  StateMachineDefinition,
  StateMachineValidator,
} from "../types";
import { Store, StoreContext } from "./types";
// import { StateMachineValidator, StateMachineDefinition } from "./fsm";

// Enhanced context that includes machine capabilities
interface EnhancedStoreContext<TState = any> extends StoreContext<TState> {
  asyncHandlers: AsyncHandlers;
  asyncOps: Record<string, AsyncOperation>;
  machineContext: MachineExecutionContext;
  executeAsyncAction: (action: Action) => Promise<void>;
}

const StoreReactContext = createContext<EnhancedStoreContext | null>(null);

/**
 * Enhanced StoreProvider with machine action support
 */
export const StoreProvider: React.FC<{
  store: Store;
  asyncHandlers?: AsyncHandlers;
  stateMachines?: StateMachineDefinition[];
  children: React.ReactNode;
}> = ({ store, asyncHandlers = {}, stateMachines = [], children }) => {
  const [asyncOps, setAsyncOps] = useState<Record<string, AsyncOperation>>({});
  const asyncControllers = useRef<Record<string, AbortController>>({});
  const debounceTimers = useRef<Record<string, number>>({});
  const retryTracker = useRef<Map<string, number>>(new Map());
  const delayedActions = useRef<Map<number, NodeJS.Timeout>>(new Map());

  // Initialize FSM validator if state machines provided
  const fsmValidator =
    stateMachines.length > 0
      ? new StateMachineValidator(stateMachines)
      : undefined;

  // Machine execution context
  const machineContext: MachineExecutionContext = {
    fsmValidator,
    getCurrentState: store.getState,
    retryTracker: retryTracker.current,
    scheduleDelayedAction: useCallback(
      (action: Action, delayMs: number) => {
        const timeoutId = setTimeout(() => {
          // Execute delayed action through the store
          if (action[0].startsWith("machine/")) {
            // Re-dispatch machine action with context
            executeActions(
              [action],
              enhancedDispatch,
              undefined,
              machineContext,
            );
          } else {
            store.dispatch(action);
          }
          delayedActions.current.delete(Date.now());
        }, delayMs);

        delayedActions.current.set(Date.now(), timeoutId);
      },
      [store],
    ),
  };

  // Enhanced dispatch that handles both sync and async actions
  const enhancedDispatch = useCallback(
    (action: Action) => {
      if (action[0].startsWith("action/async")) {
        executeAsyncAction(action);
      } else if (action[0].startsWith("machine/")) {
        // Machine actions should go through executeActions with machine context
        executeActions([action], enhancedDispatch, undefined, machineContext);
      } else {
        store.dispatch(action);
      }
    },
    [store.dispatch, machineContext],
  );

  // Async action execution (existing logic from previous examples)
  const executeAsyncAction = useCallback(
    async (action: Action) => {
      const [actionType, ...args] = action;

      // Parse strategy and operation details
      let strategy: string = "allow";
      let operationArgs = args;

      switch (actionType) {
        case "action/async-prevent":
          strategy = "prevent";
          break;
        case "action/async-cancel":
          strategy = "cancel";
          break;
        case "action/async-queue":
          strategy = "queue";
          break;
        case "action/async-debounce":
          strategy = "debounce";
          break;
        case "action/async":
          if (
            args.length >= 3 &&
            typeof args[2] === "string" &&
            ["allow", "prevent", "cancel", "queue", "debounce"].includes(
              args[2],
            )
          ) {
            strategy = args[2];
            // @ts-expect-error idk
            operationArgs = [args[0], args[1], ...args.slice(3)];
          }
          break;
        default:
          return;
      }

      const [operationId, operationType, ...restArgs] = operationArgs;

      if (!asyncHandlers[operationType]) {
        console.error(`Unknown async operation: ${operationType}`);
        return;
      }

      // Apply concurrency strategies (existing logic)
      // @ts-expect-error error
      const currentOp = asyncOps[operationId];

      switch (strategy) {
        case "prevent":
          if (currentOp?.status === "loading") {
            return;
          }
          break;
        case "cancel":
          if (
            currentOp?.status === "loading" &&
            // @ts-expect-error error
            asyncControllers.current[operationId]
          ) {
            // @ts-expect-error error
            asyncControllers.current[operationId].abort();
            setAsyncOps((prev) => ({
              ...prev,
              // @ts-expect-error error
              [operationId]: { ...prev[operationId], status: "cancelled" },
            }));
          }
          break;
        // ... other strategies
      }

      // Execute async operation (existing logic)
      await executeAsyncOperation(
        // @ts-expect-error error
        operationId,
        operationType,
        restArgs,
        strategy,
      );
    },
    [asyncOps, asyncHandlers],
  );

  // Core async operation executor (existing logic)
  const executeAsyncOperation = useCallback(
    async (
      operationId: string,
      operationType: string,
      operationArgs: any[],
      strategy: string,
    ) => {
      const controller = new AbortController();
      asyncControllers.current[operationId] = controller;

      // @ts-expect-error error
      setAsyncOps((prev) => ({
        ...prev,
        [operationId]: {
          id: operationId,
          status: "loading",
          startTime: Date.now(),
          strategy,
        },
      }));

      try {
        const result = await asyncHandlers[operationType](...operationArgs, {
          signal: controller.signal,
        });

        if (!controller.signal.aborted) {
          setAsyncOps((prev) => ({
            ...prev,
            [operationId]: {
              ...prev[operationId],
              status: "success",
              data: result,
              endTime: Date.now(),
            },
          }));

          // Handle success actions
          if (result?.successActions) {
            result.successActions.forEach((action: Action) =>
              enhancedDispatch(action),
            );
          }
        }
      } catch (error: any) {
        if (!controller.signal.aborted) {
          setAsyncOps((prev) => ({
            ...prev,
            [operationId]: {
              ...prev[operationId],
              status: "error",
              error: error.message,
              endTime: Date.now(),
            },
          }));

          // Handle error actions
          if (error?.errorActions) {
            error.errorActions.forEach((action: Action) =>
              enhancedDispatch(action),
            );
          }
        }
      } finally {
        delete asyncControllers.current[operationId];
      }
    },
    [asyncHandlers, enhancedDispatch],
  );

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Cancel all async operations
      Object.values(asyncControllers.current).forEach((controller) => {
        controller.abort();
      });

      // Clear all delayed actions
      delayedActions.current.forEach((timeout) => {
        clearTimeout(timeout);
      });

      // Clear debounce timers
      Object.values(debounceTimers.current).forEach((timer) => {
        clearTimeout(timer);
      });
    };
  }, []);

  const contextValue: EnhancedStoreContext = {
    store,
    asyncHandlers,
    asyncOps,
    machineContext,
    executeAsyncAction,
  };

  return (
    <StoreReactContext.Provider value={contextValue}>
      {children}
    </StoreReactContext.Provider>
  );
};

/**
 * Hook to access the current state (unchanged)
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
 * Enhanced useDispatch that works with machine actions
 */
export const useDispatch = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useDispatch must be used within a StoreProvider");
  }

  return useCallback(
    (action: Action) => {
      if (action[0].startsWith("action/async")) {
        context.executeAsyncAction(action);
      } else if (action[0].startsWith("machine/")) {
        // Machine actions go through executeActions with machine context
        executeActions(
          [action],
          context.store.dispatch,
          undefined,
          context.machineContext,
        );
      } else {
        context.store.dispatch(action);
      }
    },
    [context],
  );
};

/**
 * Enhanced executeActions hook with machine support
 */
export const useExecuteActions = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useExecuteActions must be used within a StoreProvider");
  }

  const dispatch = useDispatch();

  return useCallback(
    (actions: Action[] | undefined, event?: React.SyntheticEvent) => {
      return executeActions(actions, dispatch, event, context.machineContext);
    },
    [dispatch, context.machineContext],
  );
};

/**
 * Hook to access async operation state
 */
export const useAsyncOperations = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error("useAsyncOperations must be used within a StoreProvider");
  }

  return {
    asyncOps: context.asyncOps,
    isLoading: (operationId: string) =>
      context.asyncOps[operationId]?.status === "loading",
    hasError: (operationId: string) =>
      context.asyncOps[operationId]?.status === "error",
    getError: (operationId: string) => context.asyncOps[operationId]?.error,
    getData: (operationId: string) => context.asyncOps[operationId]?.data,
    getAsyncOp: (operationId: string) => context.asyncOps[operationId],
  };
};

/**
 * Hook to access machine state and utilities
 */
export const useStateMachine = (machineName: string) => {
  const context = useContext(StoreReactContext);
  const state = useStore();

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
