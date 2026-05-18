'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { executeActions as coreExecuteActions } from '../core/executeActions';
import {
  ASYNC_STATE_KEY,
  createAsyncExecutor,
  createAsyncExecutorRefs,
  disposeAsyncExecutorRefs,
  getAsyncOpFromState,
} from '../core/asyncExecutor';
import {
  Action,
  AsyncHandlers,
  AsyncOperation,
  BindingsRecord,
  MachineExecutionContext,
  StateMachineDefinition,
  StateMachineValidator,
} from '../types';
import { buildBoundHandlers, isMachineRooted } from '../bindings';
import {
  deleteAtPath,
  getInitialValueAtPath,
  getValueAtPath,
  setValueAtPath,
} from '../utils/path.utils';

/**
 * Hook for local actions with identical syntax to global actions.
 *
 * Async operation state lives at `state[_async][operationId]`. The reserved
 * `_async` key is namespaced so it doesn't collide with user state.
 *
 * Machine actions (`machine/transition`, `machine/retry`, etc.) work locally
 * when `stateMachines` is supplied. Machine state lives at `state[name].mode`,
 * matching the global API — initial state must include the slice.
 */
export function useLocalActions<T extends Record<string, any>>(
  initialState: T,
  asyncHandlers: AsyncHandlers = {},
  stateMachines: StateMachineDefinition[] = [],
  bindings: BindingsRecord = {},
) {
  const [state, setState] = useState<T>(initialState);

  // Mutable bag of long-lived primitives (controllers, timers, queues).
  // Lives across renders; never put in render state.
  const refsRef = useRef(createAsyncExecutorRefs());

  // Keep a live ref to state so the executor's getState always returns the
  // latest commit (closures over `state` would go stale across awaits).
  const stateRef = useRef(state);
  stateRef.current = state;

  // Forward-ref to the latest dispatch so the executor can re-enter dispatch
  // (for `successActions` / `errorActions`) without circular useCallback deps.
  const dispatchRef = useRef<(action: Action) => void>(() => {});

  // Machine context primitives.
  const retryTracker = useRef<Map<string, number>>(new Map());
  const delayedTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const fsmValidator = useMemo(
    () =>
      stateMachines.length > 0
        ? new StateMachineValidator(stateMachines)
        : undefined,
    [stateMachines],
  );

  const machineContext = useMemo<MachineExecutionContext>(
    () => ({
      fsmValidator,
      getCurrentState: () => stateRef.current,
      retryTracker: retryTracker.current,
      scheduleDelayedAction: (action: Action, delayMs: number) => {
        const timeoutId = setTimeout(() => {
          delayedTimers.current.delete(timeoutId);
          dispatchRef.current(action);
        }, delayMs);
        delayedTimers.current.add(timeoutId);
      },
    }),
    [fsmValidator],
  );

  // Executor closes over refs (not values); recreated only when handlers change.
  const executor = useMemo(
    () =>
      createAsyncExecutor(
        {
          dispatch: (a) => dispatchRef.current(a),
          getState: () => stateRef.current,
          asyncHandlers,
        },
        refsRef.current,
      ),
    [asyncHandlers],
  );

  const dispatch = useCallback(
    (action: Action) => {
      const [actionType] = action;

      // Machine actions route through the core executor with full context.
      if (actionType.startsWith('machine/')) {
        coreExecuteActions(
          [action],
          dispatchRef.current,
          undefined,
          machineContext,
        );
        return;
      }

      switch (actionType) {
        case 'action/save': {
          const [, path, value] = action;
          setState((prev) => setValueAtPath(prev, path, value));
          break;
        }

        case 'action/toggle': {
          const [, path] = action;
          setState((prev) => {
            const currentValue = getValueAtPath(prev, path);
            return setValueAtPath(prev, path, !currentValue);
          });
          break;
        }

        case 'action/increment': {
          const [, path, amount = 1] = action;
          setState((prev) => {
            const currentValue = getValueAtPath(prev, path) || 0;
            return setValueAtPath(prev, path, currentValue + amount);
          });
          break;
        }

        case 'action/decrement': {
          const [, path, amount = 1] = action;
          setState((prev) => {
            const currentValue = getValueAtPath(prev, path) || 0;
            return setValueAtPath(prev, path, currentValue - amount);
          });
          break;
        }

        case 'action/push': {
          const [, path, item] = action;
          setState((prev) => {
            const currentArray = getValueAtPath(prev, path) || [];
            return setValueAtPath(prev, path, [...currentArray, item]);
          });
          break;
        }

        case 'action/remove': {
          const [, path, item] = action;
          setState((prev) => {
            const currentArray = getValueAtPath(prev, path) || [];
            const filtered = currentArray.filter((x: any) => x !== item);
            return setValueAtPath(prev, path, filtered);
          });
          break;
        }

        case 'action/delete': {
          const [, path] = action;
          setState((prev) => deleteAtPath(prev, path));
          break;
        }

        case 'action/reset': {
          const [, path] = action;
          if (path) {
            setState((prev) =>
              setValueAtPath(
                prev,
                path,
                getInitialValueAtPath(initialState, path),
              ),
            );
          } else {
            // Full reset wipes user state AND async state — `_async` is
            // not in `initialState`, so replacing state with it clears it.
            setState(initialState);
          }
          break;
        }

        case 'action/merge': {
          const [, path, obj] = action;
          setState((prev) => {
            const currentValue = getValueAtPath(prev, path) || {};
            return setValueAtPath(prev, path, { ...currentValue, ...obj });
          });
          break;
        }

        case 'action/batch': {
          const [, actions] = action;
          actions.forEach((nestedAction: Action) =>
            dispatchRef.current(nestedAction),
          );
          break;
        }

        case 'action/event': {
          const [, eventAction] = action;
          // Event actions are resolved during executeActions when an event
          // is available; this branch exists for completeness.
          console.log(`Event action queued: ${eventAction}`);
          break;
        }

        case 'action/async':
        case 'action/async-prevent':
        case 'action/async-cancel':
        case 'action/async-queue':
        case 'action/async-debounce': {
          executor(action);
          break;
        }
      }
    },
    [initialState, executor, machineContext],
  );

  dispatchRef.current = dispatch;

  const executeActions = useCallback(
    (actions: Action[] | undefined, event?: React.SyntheticEvent) => {
      return coreExecuteActions(
        actions,
        dispatchRef.current,
        event,
        machineContext,
      );
    },
    [machineContext],
  );

  // The canonical dispatch API mirrored from the global hook (ADR 0023).
  // Single action: pass the tuple directly. Multiple actions: pass an array
  // of tuples. The discriminator is the first element (string vs. array).
  const actions = useCallback(
    (input: Action | Action[]) =>
      (event?: React.SyntheticEvent) => {
        const list: Action[] = Array.isArray(input[0])
          ? (input as Action[])
          : [input as Action];
        executeActions(list, event);
      },
    [executeActions],
  );

  // Cleanup on unmount: abort in-flight requests, clear timers.
  useEffect(() => {
    const refs = refsRef.current;
    const timers = delayedTimers.current;
    return () => {
      disposeAsyncExecutorRefs(refs);
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const asyncOps: Record<string, AsyncOperation> =
    state[ASYNC_STATE_KEY] || {};

  // Symmetry with `useBoundActions`: same shape, different access. Returned
  // as a function (not a hook) so callers can resolve any id during render
  // without violating rules-of-hooks. For machine-rooted entries (ADR 0022)
  // the current mode is read from `state[machine].mode` at call time.
  const getBoundActions = <P = unknown>(id: string, params?: P) => {
    const entry = bindings[id];
    if (!entry) {
      console.warn(`getBoundActions: no binding registered for id "${id}"`);
      return {};
    }
    const currentMode = isMachineRooted(entry)
      ? state[entry.machine]?.mode
      : undefined;
    return buildBoundHandlers(entry, params, executeActions, currentMode);
  };

  const getMachine = (machineName: string) => {
    const currentMode = state[machineName]?.mode;
    if (!fsmValidator) {
      return {
        currentMode,
        allowedTransitions: [] as string[],
        canTransitionTo: () => false,
        validateTransition: () => ({
          allowed: false,
          error: 'No state machines configured',
          newMode: currentMode,
        }),
      };
    }
    return {
      currentMode,
      allowedTransitions: fsmValidator.getAllowedTransitions(
        machineName,
        currentMode,
      ),
      canTransitionTo: (target: string) =>
        fsmValidator.canTransition(machineName, state, currentMode, target),
      validateTransition: (target: string) =>
        fsmValidator.validateTransition(
          machineName,
          state,
          currentMode,
          target,
        ),
    };
  };

  return {
    state,
    asyncOps,
    dispatch,
    executeActions,
    actions,
    isLoading: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.status === 'loading',
    hasError: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.status === 'error',
    getError: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.error,
    getData: (operationId: string) =>
      getAsyncOpFromState(state, operationId)?.data,
    getAsyncOp: (operationId: string) =>
      getAsyncOpFromState(state, operationId),
    getMachine,
    getBoundActions,
  };
}
