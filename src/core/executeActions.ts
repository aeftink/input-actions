// core/executeActions.ts - Enhanced with machine action support
import { Action, MachineExecutionContext } from "../types";
import { extractEventData } from "./eventExtraction";

/**
 * Enhanced executeActions that handles both regular and machine actions
 * Machine actions are processed when MachineExecutionContext is provided
 */
export function executeActions(
  actions: Action[] | undefined,
  dispatch: (action: Action) => void,
  event?: React.SyntheticEvent,
  machineContext?: MachineExecutionContext,
): void {
  if (!actions) return;

  actions.forEach((action) => {
    const [actionType, ...args] = action;

    // Handle machine actions
    if (actionType.startsWith("machine/")) {
      processMachineAction(action as any, dispatch, machineContext, event);
      return;
    }

    // Handle event actions directly
    if (actionType === "action/event") {
      const [eventAction] = args;
      if (event) {
        extractEventData(eventAction as string, event);
      } else {
        console.warn(
          `Event action ${eventAction} called without event context`,
        );
      }
      return;
    }

    // Process arguments - replace event placeholders with actual values
    const processedArgs = args.map((arg) => {
      if (typeof arg === "string" && arg.startsWith("event/")) {
        return extractEventData(arg, event);
      }
      if (Array.isArray(arg)) {
        return arg.map((nestedArg) =>
          typeof nestedArg === "string" && nestedArg.startsWith("event/")
            ? extractEventData(nestedArg, event)
            : nestedArg,
        );
      }
      return arg;
    });

    // Dispatch the processed action (existing code)
    dispatch([actionType, ...processedArgs] as Action);
  });
}

/**
 * Process machine actions with FSM validation and logic
 */
function processMachineAction(
  action: any,
  dispatch: (action: Action) => void,
  machineContext?: MachineExecutionContext,
  event?: React.SyntheticEvent,
): void {
  const [actionType, ...args] = action;

  if (!machineContext) {
    console.warn(
      `Machine action ${actionType} ignored - no machine context provided. Add stateMachines to StoreProvider to enable machine actions.`,
    );
    return;
  }

  const { fsmValidator, getCurrentState, scheduleDelayedAction, retryTracker } =
    machineContext;

  if (!fsmValidator || !getCurrentState) {
    console.warn(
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
        fsmValidator,
        getCurrentState,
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
        fsmValidator,
        getCurrentState,
      );
      break;
    }

    case "machine/force": {
      const [machineName, targetMode, ...sideEffects] = args;
      executeForceTransition(machineName, targetMode, sideEffects, dispatch);
      break;
    }

    case "machine/sequence": {
      const [machineName, steps] = args;
      executeSequenceTransition(
        machineName,
        steps,
        dispatch,
        fsmValidator,
        getCurrentState,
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
        fsmValidator,
        getCurrentState,
        retryTracker,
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
        scheduleDelayedAction,
      );
      break;
    }

    default:
      console.warn(`Unknown machine action type: ${actionType}`);
  }
}

/**
 * Execute a basic validated transition
 */
function executeTransition(
  machineName: string,
  targetMode: string,
  sideEffects: Action[],
  dispatch: (action: Action) => void,
  fsmValidator: any,
  getCurrentState: () => any,
): void {
  const currentState = getCurrentState();
  const currentMode = currentState[machineName]?.mode;

  if (!currentMode) {
    console.warn(`Machine ${machineName} not found in state or has no mode`);
    return;
  }

  const result = fsmValidator.validateTransition(
    machineName,
    currentState,
    currentMode,
    targetMode,
  );

  if (result.allowed) {
    console.log(
      `✅ Valid transition in ${machineName}: ${currentMode} → ${targetMode}`,
    );

    // Execute mode change
    dispatch(["action/save", [machineName, "mode"], targetMode]);

    // Execute FSM side effects (onExit/onEnter actions)
    if (result.sideEffects) {
      result.sideEffects.forEach((sideEffect: any) => dispatch(sideEffect));
    }

    // Execute user-provided side effects
    sideEffects.forEach((sideEffect) => {
      if (sideEffect[0].startsWith("machine/")) {
        // Recursive machine action - process it
        processMachineAction(sideEffect, dispatch, {
          fsmValidator,
          getCurrentState,
        });
      } else {
        dispatch(sideEffect);
      }
    });
  } else {
    console.warn(`❌ Invalid transition in ${machineName}: ${result.error}`);

    // Set error in state
    dispatch(["action/save", [machineName, "error"], result.error]);
  }
}

/**
 * Execute conditional transition with fallback
 */
function executeConditionalTransition(
  machineName: string,
  targetMode: string,
  successActions: Action[],
  fallbackActions: Action[],
  dispatch: (action: Action) => void,
  fsmValidator: any,
  getCurrentState: () => any,
): void {
  const currentState = getCurrentState();
  const currentMode = currentState[machineName]?.mode;

  if (!currentMode) {
    console.warn(`Machine ${machineName} not found in state or has no mode`);
    // Execute fallback actions
    fallbackActions.forEach((action) => dispatch(action));
    return;
  }

  const result = fsmValidator.validateTransition(
    machineName,
    currentState,
    currentMode,
    targetMode,
  );

  if (result.allowed) {
    console.log(
      `✅ Conditional transition in ${machineName}: ${currentMode} → ${targetMode}`,
    );

    // Execute mode change
    dispatch(["action/save", [machineName, "mode"], targetMode]);

    // Execute FSM side effects
    if (result.sideEffects) {
      result.sideEffects.forEach((sideEffect: any) => dispatch(sideEffect));
    }

    // Execute success actions
    successActions.forEach((action) => {
      if (action[0].startsWith("machine/")) {
        processMachineAction(action, dispatch, {
          fsmValidator,
          getCurrentState,
        });
      } else {
        dispatch(action);
      }
    });
  } else {
    console.log(
      `❌ Conditional transition failed in ${machineName}: ${result.error}`,
    );

    // Execute fallback actions
    fallbackActions.forEach((action) => {
      if (action[0].startsWith("machine/")) {
        processMachineAction(action, dispatch, {
          fsmValidator,
          getCurrentState,
        });
      } else {
        dispatch(action);
      }
    });
  }
}

/**
 * Execute forced transition (bypasses validation)
 */
function executeForceTransition(
  machineName: string,
  targetMode: string,
  sideEffects: Action[],
  dispatch: (action: Action) => void,
): void {
  console.log(
    `⚠️ Forced transition in ${machineName} to ${targetMode} (validation bypassed)`,
  );

  // Execute mode change without validation
  dispatch(["action/save", [machineName, "mode"], targetMode]);

  // Execute side effects
  sideEffects.forEach((sideEffect) => dispatch(sideEffect));
}

/**
 * Execute sequence of transitions
 */
function executeSequenceTransition(
  machineName: string,
  steps: Array<{ mode: string; actions?: Action[] }>,
  dispatch: (action: Action) => void,
  fsmValidator: any,
  getCurrentState: () => any,
): void {
  console.log(`🔄 Starting sequence transition in ${machineName}`);

  // Validate all steps first
  let currentMode = getCurrentState()[machineName]?.mode;

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const currentState = getCurrentState();
    const result = fsmValidator.validateTransition(
      machineName,
      currentState,
      currentMode,
      step.mode,
    );

    if (!result.allowed) {
      console.error(
        `❌ Sequence transition failed at step ${i + 1}: ${currentMode} → ${step.mode}. Error: ${result.error}`,
      );
      dispatch([
        "action/save",
        [machineName, "error"],
        `Sequence failed at step ${i + 1}: ${result.error}`,
      ]);
      return;
    }

    currentMode = step.mode;
  }

  // Execute all steps
  steps.forEach((step, index) => {
    console.log(`🔄 Sequence step ${index + 1}: transitioning to ${step.mode}`);

    // Execute mode change
    dispatch(["action/save", [machineName, "mode"], step.mode]);

    // Execute step actions
    if (step.actions) {
      step.actions.forEach((action) => {
        if (action[0].startsWith("machine/")) {
          processMachineAction(action, dispatch, {
            fsmValidator,
            getCurrentState,
          });
        } else {
          dispatch(action);
        }
      });
    }
  });

  console.log(`✅ Sequence transition completed in ${machineName}`);
}

/**
 * Execute transition with retry logic
 */
function executeRetryTransition(
  machineName: string,
  targetMode: string,
  maxRetries: number,
  retryActions: Action[],
  dispatch: (action: Action) => void,
  fsmValidator: any,
  getCurrentState: () => any,
  retryTracker?: Map<string, number>,
): void {
  const retryKey = `${machineName}:${targetMode}`;
  const currentRetries = retryTracker?.get(retryKey) || 0;

  if (currentRetries >= maxRetries) {
    console.error(
      `❌ Retry limit exceeded for ${machineName} → ${targetMode} (${maxRetries} attempts)`,
    );
    dispatch([
      "action/save",
      [machineName, "error"],
      `Retry limit exceeded after ${maxRetries} attempts`,
    ]);
    retryTracker?.delete(retryKey);
    return;
  }

  const currentState = getCurrentState();
  const currentMode = currentState[machineName]?.mode;
  const result = fsmValidator.validateTransition(
    machineName,
    currentState,
    currentMode,
    targetMode,
  );

  if (result.allowed) {
    console.log(
      `✅ Retry transition successful in ${machineName}: ${currentMode} → ${targetMode} (attempt ${currentRetries + 1})`,
    );

    // Execute mode change
    dispatch(["action/save", [machineName, "mode"], targetMode]);

    // Execute retry actions
    retryActions.forEach((action) => dispatch(action));

    // Clear retry counter
    retryTracker?.delete(retryKey);
  } else {
    console.log(
      `❌ Retry transition failed in ${machineName}: ${result.error} (attempt ${currentRetries + 1}/${maxRetries})`,
    );

    // Increment retry counter
    if (retryTracker) {
      retryTracker.set(retryKey, currentRetries + 1);
    }

    // Schedule retry with exponential backoff
    const backoffDelay = Math.pow(2, currentRetries) * 1000; // 1s, 2s, 4s, 8s...

    setTimeout(() => {
      executeRetryTransition(
        machineName,
        targetMode,
        maxRetries,
        retryActions,
        dispatch,
        fsmValidator,
        getCurrentState,
        retryTracker,
      );
    }, backoffDelay);
  }
}

/**
 * Execute delayed transition
 */
function executeDelayedTransition(
  machineName: string,
  targetMode: string,
  delayMs: number,
  delayedActions: Action[],
  dispatch: (action: Action) => void,
  scheduleDelayedAction?: (action: Action, delayMs: number) => void,
): void {
  console.log(
    `⏰ Scheduling delayed transition in ${machineName} to ${targetMode} in ${delayMs}ms`,
  );

  const delayedTransition: Action = [
    "machine/transition",
    machineName,
    targetMode,
    ...delayedActions,
  ];

  if (scheduleDelayedAction) {
    // Use provided scheduler (better for testing/control)
    scheduleDelayedAction(delayedTransition, delayMs);
  } else {
    // Use setTimeout as fallback
    setTimeout(() => {
      console.log(
        `⏰ Executing delayed transition in ${machineName} to ${targetMode}`,
      );
      dispatch(delayedTransition);
    }, delayMs);
  }
}
