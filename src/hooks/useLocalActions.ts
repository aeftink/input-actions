import { useCallback, useRef, useState } from 'react';
import { executeActions as coreExecuteActions } from '../core/executeActions';
import {
  Action,
  AsyncConcurrencyStrategy,
  AsyncHandlers,
  AsyncOperation
} from '../types';
import { getInitialValueAtPath, getValueAtPath, setValueAtPath } from '../utils/path.utils';

/**
 * Hook for local actions with identical syntax to global actions
 */
export function useLocalActions<T extends Record<string, any>>(
  initialState: T,
  asyncHandlers: AsyncHandlers = {}
) {
  const [state, setState] = useState<T>(initialState);
  const [asyncOps, setAsyncOps] = useState<Record<string, AsyncOperation>>({});
  const asyncControllers = useRef<Record<string, AbortController>>({});
  const debounceTimers = useRef<Record<string, number>>({});

  // Local action dispatcher - handles SAME actions as global
  const dispatch = useCallback((action: Action) => {
    const [actionType] = action;

    switch (actionType) {
      case 'action/save': {
        const [, path, value] = action;
        setState(prev => setValueAtPath(prev, path, value));
        break;
      }

      case 'action/toggle': {
        const [, path] = action;
        setState(prev => {
          const currentValue = getValueAtPath(prev, path);
          return setValueAtPath(prev, path, !currentValue);
        });
        break;
      }

      case 'action/increment': {
        const [, path, amount = 1] = action;
        setState(prev => {
          const currentValue = getValueAtPath(prev, path) || 0;
          return setValueAtPath(prev, path, currentValue + amount);
        });
        break;
      }

      case 'action/decrement': {
        const [, path, amount = 1] = action;
        setState(prev => {
          const currentValue = getValueAtPath(prev, path) || 0;
          return setValueAtPath(prev, path, currentValue - amount);
        });
        break;
      }

      case 'action/push': {
        const [, path, item] = action;
        setState(prev => {
          const currentArray = getValueAtPath(prev, path) || [];
          return setValueAtPath(prev, path, [...currentArray, item]);
        });
        break;
      }

      case 'action/remove': {
        const [, path, item] = action;
        setState(prev => {
          const currentArray = getValueAtPath(prev, path) || [];
          const filtered = currentArray.filter((x: any) => x !== item);
          return setValueAtPath(prev, path, filtered);
        });
        break;
      }

      case 'action/reset': {
        const [, path] = action;
        if (path) {
          setState(prev => setValueAtPath(prev, path, getInitialValueAtPath(initialState, path)));
        } else {
          setState(initialState);
          setAsyncOps({});
        }
        break;
      }

      case 'action/merge': {
        const [, path, obj] = action;
        setState(prev => {
          const currentValue = getValueAtPath(prev, path) || {};
          return setValueAtPath(prev, path, { ...currentValue, ...obj });
        });
        break;
      }

      case 'action/batch': {
        const [, actions] = action;
        actions.forEach((nestedAction: Action) => dispatch(nestedAction));
        break;
      }

      case 'action/event': {
        const [, eventAction] = action;
        // Event actions are handled during executeActions when event is available
        // This case exists for completeness but the actual work happens in eventExtraction
        console.log(`Event action queued: ${eventAction}`);
        break;
      }

      // SAME async actions as global!
      case 'action/async':
      case 'action/async-prevent':
      case 'action/async-cancel':
      case 'action/async-queue':
      case 'action/async-debounce': {
        const [, ...args] = action;
        executeLocalAsync(actionType, args);
        break;
      }
    }
  }, [initialState, asyncHandlers]);

  // Local async execution with SAME concurrency strategies as global
  const executeLocalAsync = useCallback(async (
    actionType: string,
    args: any[]
  ) => {
    // Parse action type and determine strategy (same logic as global)
    let strategy: AsyncConcurrencyStrategy = 'allow';
    let operationArgs = args;

    switch (actionType) {
      case 'action/async-prevent':
        strategy = 'prevent';
        break;
      case 'action/async-cancel':
        strategy = 'cancel';
        break;
      case 'action/async-queue':
        strategy = 'queue';
        break;
      case 'action/async-debounce':
        strategy = 'debounce';
        break;
      case 'action/async':
        if (args.length >= 3 && typeof args[2] === 'string' &&
            ['allow', 'prevent', 'cancel', 'queue', 'debounce'].includes(args[2])) {
          strategy = args[2] as AsyncConcurrencyStrategy;
          operationArgs = [args[0], args[1], ...args.slice(3)];
        }
        break;
    }

    const [operationId, operationType, ...restArgs] = operationArgs;

    if (!asyncHandlers[operationType]) {
      console.error(`Unknown async operation: ${operationType}`);
      return;
    }

    // Apply SAME concurrency strategies as global
    const currentOp = asyncOps[operationId];

    switch (strategy) {
      case 'prevent':
        if (currentOp?.status === 'loading') {
          return; // Ignore this request
        }
        break;

      case 'cancel':
        if (currentOp?.status === 'loading' && asyncControllers.current[operationId]) {
          asyncControllers.current[operationId].abort();
          setAsyncOps(prev => ({
            ...prev,
            [operationId]: { ...prev[operationId], status: 'cancelled' }
          }));
        }
        break;

      case 'queue':
        if (currentOp?.status === 'loading') {
          console.log(`Queueing async operation: ${operationId}`);
          return;
        }
        break;

      case 'debounce':
        if (debounceTimers.current[operationId]) {
          clearTimeout(debounceTimers.current[operationId]);
        }

        const debounceDelay = typeof restArgs[0] === 'number' ? restArgs[0] : 300;
        const actualArgs = typeof restArgs[0] === 'number' ? restArgs.slice(1) : restArgs;

        debounceTimers.current[operationId] = window.setTimeout(() => {
          executeAsyncOperation(operationId, operationType, actualArgs, strategy);
        }, debounceDelay);
        return;
    }

    // Execute the operation
    await executeAsyncOperation(operationId, operationType, restArgs, strategy);
  }, [asyncOps, asyncHandlers]);

  // Core async operation executor (same logic as global)
  const executeAsyncOperation = useCallback(async (
    operationId: string,
    operationType: string,
    operationArgs: any[],
    strategy: AsyncConcurrencyStrategy
  ) => {
    const controller = new AbortController();
    asyncControllers.current[operationId] = controller;

    // Start loading state
    setAsyncOps(prev => ({
      ...prev,
      [operationId]: {
        id: operationId,
        status: 'loading',
        startTime: Date.now(),
        strategy
      }
    }));

    try {
      const result = await asyncHandlers[operationType](...operationArgs, {
        signal: controller.signal
      });

      if (!controller.signal.aborted) {
        setAsyncOps(prev => ({
          ...prev,
          [operationId]: {
            ...prev[operationId],
            status: 'success',
            data: result,
            endTime: Date.now()
          }
        }));

        // Handle success actions (same as global)
        if (result?.successActions) {
          result.successActions.forEach((action: Action) => dispatch(action));
        }
      }
    } catch (error: any) {
      if (!controller.signal.aborted) {
        setAsyncOps(prev => ({
          ...prev,
          [operationId]: {
            ...prev[operationId],
            status: 'error',
            error: error.message,
            endTime: Date.now()
          }
        }));
      }
    } finally {
      delete asyncControllers.current[operationId];
    }
  }, [asyncHandlers, dispatch]);

  // Enhanced executeActions for local use (same interface as global)
  const executeActions = useCallback((
    actions: Action[] | undefined,
    event?: React.SyntheticEvent
  ) => {
    return coreExecuteActions(actions, dispatch, event);
  }, [dispatch]);

  return {
    state,
    asyncOps,
    dispatch,
    executeActions,
    // Convenience helpers (same as global)
    isLoading: (operationId: string) => asyncOps[operationId]?.status === 'loading',
    hasError: (operationId: string) => asyncOps[operationId]?.status === 'error',
    getError: (operationId: string) => asyncOps[operationId]?.error,
    getData: (operationId: string) => asyncOps[operationId]?.data,
    getAsyncOp: (operationId: string) => asyncOps[operationId]
  };
}
