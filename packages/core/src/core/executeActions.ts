// core/executeActions.ts - Action executor with machine action support
import { Action, MachineExecutionContext } from "../types.js";
import { createComponentLogger } from "../utils/logger.js";
import { extractEventData } from "./eventExtraction.js";

const log = createComponentLogger("executeActions");

/**
 * Run an array of actions. Machine actions are routed through the machine
 * context (FSM validation, side effects). Event placeholders like
 * `event/target.value` in argument positions are resolved at dispatch time.
 * `args` are the handler's call arguments, read by `event/arg` /
 * `event/arg.N`; they default to `[event]`.
 */
export function executeActions(
  actions: Action[] | undefined,
  dispatch: (action: Action) => void,
  event?: React.SyntheticEvent,
  machineContext?: MachineExecutionContext,
  args?: readonly unknown[],
): void {
  if (!actions) return;
  const callArgs = args ?? (event !== undefined ? [event] : []);

  actions.forEach((action) => {
    const [actionType, ...args] = action;

    if (actionType.startsWith("machine/")) {
      processMachineAction(action as any, dispatch, machineContext, event);
      return;
    }

    if (actionType === "action/event") {
      const [eventAction] = args;
      if (event) {
        extractEventData(eventAction as string, event);
      } else {
        log.warn(`Event action ${eventAction} called without event context`);
      }
      return;
    }

    dispatch(resolveEventArgs(action, event, callArgs));
  });
}

const isPlaceholder = (v: unknown): v is string =>
  typeof v === "string" && v.startsWith("event/");

const ARG_PLACEHOLDER = /^event\/arg(?:\.(\d+))?$/;

function resolvePlaceholder(
  placeholder: string,
  event: React.SyntheticEvent | undefined,
  args: readonly unknown[],
): unknown {
  const arg = ARG_PLACEHOLDER.exec(placeholder);
  if (arg) return args[arg[1] === undefined ? 0 : Number(arg[1])];
  return extractEventData(placeholder, event);
}

/**
 * Replace event placeholders with values from the dispatched event.
 * Placeholders resolve in an action's own args and one array level down
 * (paths, push payloads). `action/batch` members are full actions, so each
 * is resolved recursively — the batch is the only nesting where the event
 * would otherwise be lost before the members reach the reducer.
 * Machine members are left as-is: machine actions don't read the event.
 */
function resolveEventArgs(
  action: Action,
  event: React.SyntheticEvent | undefined,
  callArgs: readonly unknown[],
): Action {
  const [actionType, ...args] = action;

  if (actionType === "action/batch") {
    const members = (args[0] ?? []) as Action[];
    const resolved: Action[] = [];
    for (const member of members) {
      if (member[0] === "action/event") {
        // Same as top level: run the side effect (preventDefault, ...) now;
        // it has no state change to carry into the batch.
        if (event) extractEventData(member[1] as string, event);
        else log.warn(`Event action ${member[1]} called without event context`);
        continue;
      }
      resolved.push(
        member[0].startsWith("machine/")
          ? member
          : resolveEventArgs(member, event, callArgs),
      );
    }
    return ["action/batch", resolved];
  }

  const processedArgs = args.map((arg) => {
    if (isPlaceholder(arg)) return resolvePlaceholder(arg, event, callArgs);
    if (Array.isArray(arg)) {
      return arg.map((nested) =>
        isPlaceholder(nested)
          ? resolvePlaceholder(nested, event, callArgs)
          : nested,
      );
    }
    return arg;
  });

  return [actionType, ...processedArgs] as Action;
}

/**
 * Run a side effect — if it's a machine action, recurse with full context;
 * otherwise just dispatch. Used everywhere we forward arrays of side effects.
 */
function dispatchSideEffect(
  sideEffect: Action,
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  if (sideEffect[0].startsWith("machine/")) {
    processMachineAction(sideEffect as any, dispatch, machineContext);
  } else {
    dispatch(sideEffect);
  }
}

/**
 * Commit a successful mode change. A successful transition supersedes any
 * error left by an earlier rejected one, so `state[machine].error` is
 * removed in the same update (one batch -> one store commit) rather than
 * lingering in the UI. No error present -> plain mode save.
 */
function commitMode(
  machineName: string,
  mode: string,
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  // A new state visit: timers scheduled in the previous one stop applying.
  const epochs = machineContext.modeEpochs;
  epochs?.set(machineName, (epochs.get(machineName) ?? 0) + 1);
  const save: Action = ["action/save", [machineName, "mode"], mode];
  const hasError =
    machineContext.getCurrentState?.()?.[machineName]?.error !== undefined;
  dispatch(
    hasError
      ? ["action/batch", [save, ["action/delete", [machineName, "error"]]]]
      : save,
  );
}

function processMachineAction(
  action: any,
  dispatch: (action: Action) => void,
  machineContext?: MachineExecutionContext,
  _event?: React.SyntheticEvent,
): void {
  const [actionType, ...args] = action;

  if (!machineContext) {
    log.warn(
      `Machine action ${actionType} ignored - no machine context provided. Add stateMachines to StoreProvider to enable machine actions.`,
    );
    return;
  }

  const { fsmValidator, getCurrentState } = machineContext;

  if (!fsmValidator || !getCurrentState) {
    log.warn(
      `Machine action ${actionType} ignored - FSM validator or state getter not available`,
    );
    return;
  }

  switch (actionType) {
    case "machine/transition": {
      const [machineName, targetMode, ...sideEffects] = args;
      executeTransition(
        machineName,
        targetMode,
        sideEffects,
        dispatch,
        machineContext,
      );
      break;
    }

    case "machine/transition-if": {
      const [machineName, targetMode, successActions, fallbackActions] = args;
      executeConditionalTransition(
        machineName,
        targetMode,
        successActions,
        fallbackActions,
        dispatch,
        machineContext,
      );
      break;
    }

    case "machine/force": {
      const [machineName, targetMode, ...sideEffects] = args;
      executeForceTransition(
        machineName,
        targetMode,
        sideEffects,
        dispatch,
        machineContext,
      );
      break;
    }

    case "machine/sequence": {
      const [machineName, steps] = args;
      executeSequenceTransition(
        machineName,
        steps,
        dispatch,
        machineContext,
      );
      break;
    }

    case "machine/retry": {
      const [machineName, targetMode, maxRetries, retryActions] = args;
      executeRetryTransition(
        machineName,
        targetMode,
        maxRetries,
        retryActions,
        dispatch,
        machineContext,
      );
      break;
    }

    case "machine/delay": {
      const [machineName, targetMode, delayMs, delayedActions] = args;
      executeDelayedTransition(
        machineName,
        targetMode,
        delayMs,
        delayedActions,
        dispatch,
        machineContext,
      );
      break;
    }

    default:
      log.warn(`Unknown machine action type: ${actionType}`);
  }
}

function executeTransition(
  machineName: string,
  targetMode: string,
  sideEffects: Action[],
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  const { fsmValidator, getCurrentState } = machineContext;
  const currentState = getCurrentState!();
  const currentMode = fsmValidator!.getMode(machineName, currentState);

  if (!currentMode) {
    log.warn(`Machine ${machineName} not found in state or has no mode`);
    return;
  }

  const result = fsmValidator!.validateTransition(
    machineName,
    currentState,
    currentMode,
    targetMode,
  );

  if (result.allowed) {
    log.debug(
      `Valid transition in ${machineName}: ${currentMode} -> ${targetMode}`,
    );

    commitMode(machineName, targetMode, dispatch, machineContext);

    if (result.sideEffects) {
      result.sideEffects.forEach((sideEffect) =>
        dispatchSideEffect(sideEffect, dispatch, machineContext),
      );
    }

    sideEffects.forEach((sideEffect) =>
      dispatchSideEffect(sideEffect, dispatch, machineContext),
    );
  } else {
    log.warn(`Invalid transition in ${machineName}: ${result.error}`);
    dispatch(["action/save", [machineName, "error"], result.error]);
  }
}

function executeConditionalTransition(
  machineName: string,
  targetMode: string,
  successActions: Action[],
  fallbackActions: Action[],
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  const { fsmValidator, getCurrentState } = machineContext;
  const currentState = getCurrentState!();
  const currentMode = fsmValidator!.getMode(machineName, currentState);

  if (!currentMode) {
    log.warn(`Machine ${machineName} not found in state or has no mode`);
    fallbackActions.forEach((action) =>
      dispatchSideEffect(action, dispatch, machineContext),
    );
    return;
  }

  const result = fsmValidator!.validateTransition(
    machineName,
    currentState,
    currentMode,
    targetMode,
  );

  if (result.allowed) {
    log.debug(
      `Conditional transition in ${machineName}: ${currentMode} -> ${targetMode}`,
    );

    commitMode(machineName, targetMode, dispatch, machineContext);

    if (result.sideEffects) {
      result.sideEffects.forEach((sideEffect) =>
        dispatchSideEffect(sideEffect, dispatch, machineContext),
      );
    }

    successActions.forEach((action) =>
      dispatchSideEffect(action, dispatch, machineContext),
    );
  } else {
    log.debug(
      `Conditional transition failed in ${machineName}: ${result.error}`,
    );

    fallbackActions.forEach((action) =>
      dispatchSideEffect(action, dispatch, machineContext),
    );
  }
}

function executeForceTransition(
  machineName: string,
  targetMode: string,
  sideEffects: Action[],
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  const { fsmValidator, getCurrentState } = machineContext;
  const currentMode = fsmValidator!.getMode(machineName, getCurrentState!());

  // Force bypasses allowedTransitions and invariants, not lifecycle hooks —
  // a forced entry into a state must still run its onEnter (e.g. an async).
  const hooks = fsmValidator!.getTransitionHooks(
    machineName,
    currentMode,
    targetMode,
  );
  if (hooks === null) {
    const error = `Invalid target state: ${targetMode}`;
    log.warn(`Forced transition in ${machineName} rejected: ${error}`);
    dispatch(["action/save", [machineName, "error"], error]);
    return;
  }

  log.warn(
    `Forced transition in ${machineName} to ${targetMode} (validation bypassed)`,
  );

  commitMode(machineName, targetMode, dispatch, machineContext);

  hooks.forEach((sideEffect) =>
    dispatchSideEffect(sideEffect, dispatch, machineContext),
  );

  sideEffects.forEach((sideEffect) =>
    dispatchSideEffect(sideEffect, dispatch, machineContext),
  );
}

function executeSequenceTransition(
  machineName: string,
  steps: Array<{ mode: string; actions?: Action[] }>,
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  const { fsmValidator, getCurrentState } = machineContext;

  log.debug(`Starting sequence transition in ${machineName}`);

  // Pre-validate the whole sequence, collecting each step's sideEffects
  // (onExit + onEnter) so we can fire them during execution. Without this,
  // entering a state via sequence would silently skip its onEnter hooks —
  // surprising and inconsistent with regular `machine/transition`.
  //
  // Validation runs against a projected state: after each step, its mode and
  // its sync writes (onExit/onEnter + step.actions) are applied with the
  // shared reducer, so a later step's invariants see what earlier steps
  // write. Nothing commits until every step passes, so the sequence stays
  // atomic. Async, event and machine side effects aren't projected (ADR 0012).
  const { projectAction } = machineContext;
  let projected = getCurrentState!();
  let currentMode = fsmValidator!.getMode(machineName, projected);
  const stepSideEffects: Array<Action[] | undefined> = [];

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const result = fsmValidator!.validateTransition(
      machineName,
      projected,
      currentMode,
      step.mode,
    );

    if (!result.allowed) {
      log.error(
        `Sequence transition failed at step ${i + 1}: ${currentMode} -> ${step.mode}. Error: ${result.error}`,
      );
      dispatch([
        "action/save",
        [machineName, "error"],
        `Sequence failed at step ${i + 1}: ${result.error}`,
      ]);
      return;
    }

    stepSideEffects.push(result.sideEffects);
    currentMode = step.mode;

    if (projectAction) {
      projected = projectAction(projected, [
        "action/save",
        [machineName, "mode"],
        step.mode,
      ]);
      for (const action of [...(result.sideEffects ?? []), ...(step.actions ?? [])]) {
        projected = projectAction(projected, action);
      }
    }
  }

  // Then run them. Each step fires its FSM sideEffects (onExit/onEnter),
  // then any user-provided `step.actions`. Matches `machine/transition`'s
  // dispatch order.
  steps.forEach((step, index) => {
    log.debug(`Sequence step ${index + 1}: transitioning to ${step.mode}`);

    commitMode(machineName, step.mode, dispatch, machineContext);

    stepSideEffects[index]?.forEach((sideEffect) =>
      dispatchSideEffect(sideEffect, dispatch, machineContext),
    );

    step.actions?.forEach((action) =>
      dispatchSideEffect(action, dispatch, machineContext),
    );
  });

  log.debug(`Sequence transition completed in ${machineName}`);
}

function executeRetryTransition(
  machineName: string,
  targetMode: string,
  maxRetries: number,
  retryActions: Action[],
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  const { fsmValidator, getCurrentState, retryTracker } = machineContext;
  const retryKey = `${machineName}:${targetMode}`;
  const currentRetries = retryTracker?.get(retryKey) || 0;

  if (currentRetries >= maxRetries) {
    log.error(
      `Retry limit exceeded for ${machineName} -> ${targetMode} (${maxRetries} attempts)`,
    );
    dispatch([
      "action/save",
      [machineName, "error"],
      `Retry limit exceeded after ${maxRetries} attempts`,
    ]);
    retryTracker?.delete(retryKey);
    return;
  }

  const currentState = getCurrentState!();
  const currentMode = fsmValidator!.getMode(machineName, currentState);
  const result = fsmValidator!.validateTransition(
    machineName,
    currentState,
    currentMode,
    targetMode,
  );

  if (result.allowed) {
    log.debug(
      `Retry transition successful in ${machineName}: ${currentMode} -> ${targetMode} (attempt ${currentRetries + 1})`,
    );

    commitMode(machineName, targetMode, dispatch, machineContext);

    result.sideEffects?.forEach((sideEffect) =>
      dispatchSideEffect(sideEffect, dispatch, machineContext),
    );

    retryActions.forEach((action) =>
      dispatchSideEffect(action, dispatch, machineContext),
    );

    retryTracker?.delete(retryKey);
  } else {
    log.debug(
      `Retry transition failed in ${machineName}: ${result.error} (attempt ${currentRetries + 1}/${maxRetries})`,
    );

    if (retryTracker) {
      retryTracker.set(retryKey, currentRetries + 1);
    }

    const backoffDelay = Math.pow(2, currentRetries) * 1000; // 1s, 2s, 4s, 8s...

    scheduleInVisit(
      machineName,
      backoffDelay,
      machineContext,
      () =>
        executeRetryTransition(
          machineName,
          targetMode,
          maxRetries,
          retryActions,
          dispatch,
          machineContext,
        ),
      // The machine moved on while backing off: the retry chain is void.
      () => retryTracker?.delete(retryKey),
    );
  }
}

/**
 * Schedule `fn` for the machine's current state visit. If the machine
 * commits any mode change before the timer fires (including leaving and
 * re-entering the same state), the timer is dropped (ADR 0025). The mode
 * is compared too, to catch modes written directly with `action/save`.
 */
function scheduleInVisit(
  machineName: string,
  delayMs: number,
  machineContext: MachineExecutionContext,
  fn: () => void,
  onCancel?: () => void,
): void {
  const { modeEpochs, fsmValidator, getCurrentState } = machineContext;
  const epoch = modeEpochs?.get(machineName) ?? 0;
  const mode = fsmValidator!.getMode(machineName, getCurrentState!());

  const run = () => {
    const stillHere =
      (modeEpochs?.get(machineName) ?? 0) === epoch &&
      fsmValidator!.getMode(machineName, getCurrentState!()) === mode;
    if (!stillHere) {
      log.debug(
        `Timer for ${machineName} dropped: machine left ${mode} before it fired`,
      );
      onCancel?.();
      return;
    }
    fn();
  };

  if (machineContext.scheduleCallback) {
    machineContext.scheduleCallback(run, delayMs);
  } else {
    setTimeout(run, delayMs);
  }
}

function executeDelayedTransition(
  machineName: string,
  targetMode: string,
  delayMs: number,
  delayedActions: Action[],
  dispatch: (action: Action) => void,
  machineContext: MachineExecutionContext,
): void {
  log.debug(
    `Scheduling delayed transition in ${machineName} to ${targetMode} in ${delayMs}ms`,
  );

  const delayedTransition: Action = [
    "machine/transition",
    machineName,
    targetMode,
    ...delayedActions,
  ];

  scheduleInVisit(machineName, delayMs, machineContext, () => {
    log.debug(
      `Executing delayed transition in ${machineName} to ${targetMode}`,
    );
    dispatchSideEffect(delayedTransition, dispatch, machineContext);
  });
}
