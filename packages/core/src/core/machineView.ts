// core/machineView.ts - What useStateMachine, useMachines and the local
// getMachine return. One implementation so the global and local forms can't
// drift apart.
import type { TransitionResult } from '../types.js';
import { createComponentLogger } from '../utils/logger.js';
import type { StateMachineValidator } from './fsm.js';

const log = createComponentLogger('machines');

/**
 * A machine's state and transition checks, as returned by `useStateMachine`,
 * `useMachines` and `useLocalActions().getMachine`.
 *
 * The fields describe the render: they're what the component shows. The
 * methods check against the latest state when called, so an event handler
 * asks the same question the transition it's about to dispatch will.
 */
export interface MachineView {
  /** The current mode, or the definition's `initialState` before the first transition. */
  currentMode: string;
  /** The last rejected transition's message; cleared by the next successful one. */
  error: string | undefined;
  /** Modes the current mode declares it can move to (invariants not checked). */
  allowedTransitions: string[];
  /** Whether a transition to `targetMode` would be accepted right now. */
  canTransitionTo(targetMode: string): boolean;
  /** The full result a transition to `targetMode` would have right now. */
  validateTransition(targetMode: string): TransitionResult;
}

const warned = new Set<string>();

/**
 * @param state - the state the component rendered with
 * @param getLatestState - the state transitions will see when dispatched
 * @param where - names the caller in the one-time warning
 */
export function machineView(
  validator: StateMachineValidator | undefined,
  machineName: string,
  state: any,
  getLatestState: () => any,
  where: string,
): MachineView {
  const slice = state?.[machineName];
  // Typed `string`: only an unregistered name with no slice reads undefined.
  const currentMode = (validator?.getMode(machineName, state) ?? slice?.mode) as string;
  const error: string | undefined = slice?.error;

  if (!validator) {
    const key = `${where}:${machineName}`;
    if (!warned.has(key)) {
      warned.add(key);
      log.warn(
        `${where}(${machineName}): no state machines configured. Pass stateMachines to ${where === 'getMachine' ? 'useLocalActions' : 'StoreProvider'}.`,
      );
    }
    const rejected = (): TransitionResult => ({
      allowed: false,
      error: 'No state machines configured',
      newMode: currentMode,
    });
    return {
      currentMode,
      error,
      allowedTransitions: [],
      canTransitionTo: () => false,
      validateTransition: rejected,
    };
  }

  const validate = (targetMode: string) => {
    const latest = getLatestState();
    return validator.validateTransition(
      machineName,
      latest,
      validator.getMode(machineName, latest),
      targetMode,
    );
  };
  return {
    currentMode,
    error,
    allowedTransitions: validator.getAllowedTransitions(machineName, currentMode),
    canTransitionTo: (targetMode) => validate(targetMode).allowed,
    validateTransition: validate,
  };
}
