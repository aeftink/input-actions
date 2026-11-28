// core/fsm.ts - Finite state machine validator.
//
// Lives here (not in types.ts) because it's a runtime class with logic, not
// a type declaration. Imports only types from ../types — keeps the layering
// one-way (core depends on types, not vice versa).
import type {
  Action,
  StateMachineDefinition,
  TransitionResult,
} from '../types';

export class StateMachineValidator {
  private machines: Map<string, StateMachineDefinition> = new Map();

  constructor(machines: StateMachineDefinition[]) {
    machines.forEach((machine) => {
      this.machines.set(machine.name, machine);
    });
  }

  /**
   * Validate a state transition and return transition details.
   */
  validateTransition(
    machineName: string,
    currentState: any,
    fromMode: string,
    toMode: string,
  ): TransitionResult {
    const machine = this.machines.get(machineName);

    if (!machine) {
      return {
        allowed: false,
        error: `Unknown state machine: ${machineName}`,
        newMode: fromMode,
      };
    }

    const currentStateDefinition = machine.states[fromMode];
    const targetStateDefinition = machine.states[toMode];

    if (!currentStateDefinition) {
      return {
        allowed: false,
        error: `Invalid current state: ${fromMode}`,
        newMode: fromMode,
      };
    }

    if (!targetStateDefinition) {
      return {
        allowed: false,
        error: `Invalid target state: ${toMode}`,
        newMode: fromMode,
      };
    }

    if (!currentStateDefinition.allowedTransitions.includes(toMode)) {
      return {
        allowed: false,
        error: `Invalid transition from ${fromMode} to ${toMode}. Allowed: [${currentStateDefinition.allowedTransitions.join(', ')}]`,
        newMode: fromMode,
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
          newMode: fromMode,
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
  getAllowedTransitions(machineName: string, currentMode: string): string[] {
    const machine = this.machines.get(machineName);
    if (!machine || !machine.states[currentMode]) {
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
    fromMode: string,
    toMode: string,
  ): boolean {
    return this.validateTransition(machineName, currentState, fromMode, toMode)
      .allowed;
  }
}
