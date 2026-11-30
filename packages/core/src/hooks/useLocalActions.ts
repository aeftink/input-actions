'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { executeActions as coreExecuteActions } from '../core/executeActions.js';
import {
  ASYNC_STATE_KEY,
  createAsyncExecutor,
  createAsyncExecutorRefs,
  disposeAsyncExecutorRefs,
  getAsyncOpFromState,
} from '../core/asyncExecutor.js';
import {
  Action,
  AsyncHandlers,
  AsyncOperation,
  BindingsRecord,
  MachineExecutionContext,
  StateMachineDefinition,
  StateMachineValidator,
} from '../types.js';
import {
  buildBoundHandlers,
  isMachineRooted,
  reportBindings,
  type BoundActionsFn,
  type BoundHandler,
} from '../bindings.js';
import { shallowEqual } from '../utils/shallowEqual.js';
import { useShallowStable } from './useShallowStable.js';
import { applyAction } from '../store/applyAction.js';
import { createComponentLogger } from '../utils/logger.js';

const log = createComponentLogger('useLocalActions');

/**
 * Hook for local actions with identical syntax to global actions.
 *
 * Async operation state lives at `state[_async][operationId]`. The reserved
 * `_async` key is namespaced so it doesn't collide with user state.
 *
 * Machine actions (`machine/transition`, `machine/retry`, etc.) work locally
 * when `stateMachines` is supplied. Machine state lives at `state[name].mode`,
 * matching the global API; a missing mode falls back to the definition's
 * `initialState` (ADR 0025).
 */
export function useLocalActions<
  T extends Record<string, any>,
  B extends BindingsRecord = BindingsRecord,
>(
  initialState: T,
  asyncHandlersProp: AsyncHandlers = {},
  stateMachinesProp: StateMachineDefinition[] = [],
  bindingsProp: B = {} as B,
) {
  const [state, setState] = useState<T>(initialState);

  // Mutable bag of long-lived primitives (controllers, timers, queues).
  // Lives across renders; never put in render state.
  const refsRef = useRef(createAsyncExecutorRefs());

  // Keep a live ref to state so the executor's getState always returns the
  // latest commit (closures over `state` would go stale across awaits).
  const stateRef = useRef(state);
  stateRef.current = state;
  const initialStateRef = useRef(initialState);
  initialStateRef.current = initialState;

  // Forward-ref to the latest dispatch so the executor can re-enter dispatch
  // (for `successActions` / `errorActions`) without circular useCallback deps.
  const dispatchRef = useRef<(action: Action) => void>(() => {});

  // Machine context primitives.
  const retryTracker = useRef<Map<string, number>>(new Map());
  const modeEpochs = useRef<Map<string, number>>(new Map());
  const delayedTimers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // Inline props (`stateMachines={[a, b]}`, a `= {}` default) are new every
  // render; keep the previous value while it's shallow-equal so the
  // validator, executor, context and bound handlers aren't rebuilt.
  const machines = useShallowStable(stateMachinesProp);
  const asyncHandlers = useShallowStable(asyncHandlersProp);
  const bindings = useShallowStable(bindingsProp);

  const fsmValidator = useMemo(
    () =>
      machines.length > 0 ? new StateMachineValidator(machines) : undefined,
    [machines],
  );

  const machineContext = useMemo<MachineExecutionContext>(
    () => ({
      fsmValidator,
      getCurrentState: () => stateRef.current,
      retryTracker: retryTracker.current,
      modeEpochs: modeEpochs.current,
      // Ref, not a dep: inline initialState objects would rebuild the
      // context (and every handler) each render.
      projectAction: (s: any, a: Action) =>
        applyAction(s, a, initialStateRef.current),
      scheduleCallback: (fn: () => void, delayMs: number) => {
        const timeoutId = setTimeout(() => {
          delayedTimers.current.delete(timeoutId);
          fn();
        }, delayMs);
        delayedTimers.current.add(timeoutId);
      },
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

      // Nested batch members re-enter dispatch so async/machine actions
      // inside a batch still route through the executor.
      if (actionType === 'action/batch') {
        const [, actions] = action;
        actions.forEach((nestedAction: Action) =>
          dispatchRef.current(nestedAction),
        );
        return;
      }

      if (actionType.startsWith('action/async')) {
        executor(action);
        return;
      }

      // Sync actions go through the shared reducer (ADR 0015). `stateRef` is
      // written synchronously so machine validation and async follow-ups in
      // the same tick read the committed value, not the last render's.
      const prev = stateRef.current;
      const next = applyAction(prev, action, initialStateRef.current);
      if (next === prev) return;
      stateRef.current = next;
      setState(next);
    },
    [executor, machineContext],
  );

  dispatchRef.current = dispatch;

  const executeActions = useCallback(
    (
      actions: Action[] | undefined,
      event?: React.SyntheticEvent,
      args?: readonly unknown[],
    ) => {
      return coreExecuteActions(
        actions,
        dispatchRef.current,
        event,
        machineContext,
        args,
      );
    },
    [machineContext],
  );

  // The canonical dispatch API mirrored from the global hook (ADR 0023).
  // Single action: pass the tuple directly. Multiple actions: pass an array
  // of tuples. The discriminator is the first element (string vs. array).
  const actions = useCallback(
    (input: Action | Action[]) =>
      (...args: any[]): void => {
        const list: Action[] = Array.isArray(input[0])
          ? (input as Action[])
          : [input as Action];
        executeActions(list, args[0], args);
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

  // Flag machine-rooted bindings that name unknown machines or states (#13).
  useEffect(() => {
    reportBindings(bindings, fsmValidator, log);
  }, [bindings, fsmValidator]);

  // Last handler set per id, reused while its inputs are unchanged (params
  // compared shallowly) so inline params don't rebuild handlers every render.
  const boundCache = useRef(
    new Map<
      string,
      {
        entry: unknown;
        params: unknown;
        mode: string | undefined;
        execute: unknown;
        handlers: Record<string, BoundHandler>;
      }
    >(),
  );

  const asyncOps: Record<string, AsyncOperation> =
    state[ASYNC_STATE_KEY] || {};

  // Symmetry with `useBoundActions`: same shape, different access. Returned
  // as a function (not a hook) so callers can resolve any id during render
  // without violating rules-of-hooks. For machine-rooted entries (ADR 0022)
  // the current mode is read from `state[machine].mode` at call time.
  // Typed against the `bindings` argument: ids, params and handler
  // signatures are inferred (ADR 0026). Loose when no record is passed.
  const getBoundActions = ((id: string, params?: unknown) => {
    const entry = bindings[id];
    if (!entry) {
      log.warn(`getBoundActions: no binding registered for id "${id}"`);
      return {};
    }
    const currentMode = isMachineRooted(entry)
      ? (fsmValidator?.getMode(entry.machine, state) ?? state[entry.machine]?.mode)
      : undefined;
    const cached = boundCache.current.get(id);
    if (
      cached &&
      cached.entry === entry &&
      cached.mode === currentMode &&
      cached.execute === executeActions &&
      shallowEqual(cached.params, params)
    ) {
      return cached.handlers;
    }
    const handlers = buildBoundHandlers(entry, params, executeActions, currentMode);
    boundCache.current.set(id, {
      entry,
      params,
      mode: currentMode,
      execute: executeActions,
      handlers,
    });
    return handlers;
  }) as BoundActionsFn<B>;

  const getMachine = (machineName: string) => {
    // No mode in state yet -> the definition's initialState (ADR 0025).
    // Typed `string` to match useStateMachine (see the note there).
    const currentMode = (fsmValidator?.getMode(machineName, state) ??
      state[machineName]?.mode) as string;
    // Same shape as global useStateMachine, including the last rejection.
    const error: string | undefined = state[machineName]?.error;
    if (!fsmValidator) {
      return {
        currentMode,
        error,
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
      error,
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
