// core/fsm.ts - Finite state machine validator.
//
// Lives here (not in types.ts) because it's a runtime class with logic, not
// a type declaration. Imports only types from ../types — keeps the layering
// one-way (core depends on types, not vice versa).
import type {
  Action,
  StateMachineDefinition,
  TransitionResult,
} from '../types.js';
import { createComponentLogger } from '../utils/logger.js';

const log = createComponentLogger('StateMachineValidator');

/**
 * Checks transitions against a set of machine definitions. `StoreProvider`
 * and `useLocalActions` build one from their `stateMachines`; construct one
 * yourself to unit-test machines or to pass to `validateBindings`.
 */
export class StateMachineValidator {
  private machines: Map<string, StateMachineDefinition> = new Map();

  constructor(machines: StateMachineDefinition[]) {
    machines.forEach((machine) => {
      if (!machine.states[machine.initialState]) {
        log.warn(
          `Machine ${machine.name}: initialState "${machine.initialState}" is not a declared state. Declared: [${Object.keys(machine.states).join(', ')}]`,
        );
      }
      this.machines.set(machine.name, machine);
    });
  }

  /**
   * The machine's current mode: `state[name].mode`, or the definition's
   * `initialState` when state has no mode yet. The fallback lets a store
   * omit the slice (it's created by the first transition) without an extra
   * commit on mount, which would also diverge between server and client
   * renders. A mode present in state always wins (ADR 0025).
   */
  getMode(machineName: string, state: any): string | undefined {
    return state?.[machineName]?.mode ?? this.machines.get(machineName)?.initialState;
  }

  /** Names of the configured machines. */
  getMachineNames(): string[] {
    return [...this.machines.keys()];
  }

  /** Declared state names of a machine, or undefined if it isn't configured. */
  getStates(machineName: string): string[] | undefined {
    const machine = this.machines.get(machineName);
    return machine ? Object.keys(machine.states) : undefined;
  }

  /**
   * Validate a state transition and return transition details.
   */
  validateTransition(
    machineName: string,
    currentState: any,
    // undefined = the machine has no mode (no slice, no initialState).
    fromMode: string | undefined,
    toMode: string,
  ): TransitionResult {
    const machine = this.machines.get(machineName);
    const stay = fromMode as string;

    if (!machine) {
      return {
        allowed: false,
        error: `Unknown state machine: ${machineName}`,
        newMode: stay,
      };
    }

    const currentStateDefinition =
      fromMode !== undefined ? machine.states[fromMode] : undefined;
    const targetStateDefinition = machine.states[toMode];

    if (!currentStateDefinition) {
      return {
        allowed: false,
        error: `Invalid current state: ${fromMode}`,
        newMode: stay,
      };
    }

    if (!targetStateDefinition) {
      return {
        allowed: false,
        error: `Invalid target state: ${toMode}`,
        newMode: stay,
      };
    }

    if (!currentStateDefinition.allowedTransitions.includes(toMode)) {
      return {
        allowed: false,
        error: `Invalid transition from ${fromMode} to ${toMode}. Allowed: [${currentStateDefinition.allowedTransitions.join(', ')}]`,
        newMode: stay,
      };
    }

    // Check target state invariants against a hypothetical post-transition state.
    if (targetStateDefinition.invariants) {
      const hypotheticalState = {
        ...currentState,
        [machineName]: {
          ...currentState[machineName],
          mode: toMode,
        },
      };

      const invariantError = targetStateDefinition.invariants(hypotheticalState);
      if (invariantError) {
        return {
          allowed: false,
          error: `State invariant violation: ${invariantError}`,
          newMode: stay,
        };
      }
    }

    // Collect onExit + onEnter side effects.
    const sideEffects: Action[] = [];
    if (currentStateDefinition.onExit) {
      sideEffects.push(...currentStateDefinition.onExit);
    }
    if (targetStateDefinition.onEnter) {
      sideEffects.push(...targetStateDefinition.onEnter);
    }

    return {
      allowed: true,
      newMode: toMode,
      sideEffects: sideEffects.length > 0 ? sideEffects : undefined,
    };
  }

  /**
   * onExit(from) + onEnter(to) without validating the transition — for
   * `machine/force`, which bypasses `allowedTransitions` and invariants but
   * must still run lifecycle hooks. Returns null if the machine or target
   * state doesn't exist (an unknown `from` just contributes no onExit).
   */
  getTransitionHooks(
    machineName: string,
    fromMode: string | undefined,
    toMode: string,
  ): Action[] | null {
    const machine = this.machines.get(machineName);
    const target = machine?.states[toMode];
    if (!machine || !target) return null;
    const from = fromMode !== undefined ? machine.states[fromMode] : undefined;
    return [...(from?.onExit ?? []), ...(target.onEnter ?? [])];
  }

  /**
   * Get the list of states the current mode is allowed to transition to.
   */
  getAllowedTransitions(
    machineName: string,
    currentMode: string | undefined,
  ): string[] {
    const machine = this.machines.get(machineName);
    if (!machine || currentMode === undefined || !machine.states[currentMode]) {
      return [];
    }
    return machine.states[currentMode].allowedTransitions;
  }

  /**
   * Check whether a specific transition is currently valid.
   */
  canTransition(
    machineName: string,
    currentState: any,
    fromMode: string | undefined,
    toMode: string,
  ): boolean {
    return this.validateTransition(machineName, currentState, fromMode, toMode)
      .allowed;
  }
}
