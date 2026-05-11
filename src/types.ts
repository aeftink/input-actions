// types.ts - Complete types including FSM support
// Action types
export type ActionType =
  | 'action/save'
  | 'action/toggle'
  | 'action/increment'
  | 'action/decrement'
  | 'action/push'
  | 'action/remove'
  | 'action/merge'
  | 'action/reset'
  | 'action/batch'
  | 'action/async'
  | 'action/async-prevent'
  | 'action/async-cancel'
  | 'action/async-queue'
  | 'action/async-debounce'
  | 'action/event'; // New action type for event handling

// Async concurrency strategies
export type AsyncConcurrencyStrategy =
  | 'allow'
  | 'prevent'
  | 'cancel'
  | 'queue'
  | 'debounce';

// Options bag accepted in the strategy slot of `action/async`.
// Lets callers declare follow-up actions at the call site instead of
// returning them from handlers.
export interface AsyncOptions {
  strategy?: AsyncConcurrencyStrategy;
  onSuccess?: Action[];
  onError?: Action[];
  delay?: number; // for `debounce` strategy
}

// Event placeholders for late binding
export type EventPlaceholder =
  | 'event/target.value'
  | 'event/target.checked'
  | 'event/target.selectedIndex'
  | 'event/target.files'
  | 'event/key'
  | 'event/keyCode'
  | 'event/clientX'
  | 'event/clientY'
  | 'event/preventDefault'
  | 'event/stopPropagation'
  | 'event/target.dataset'
  | 'event/timestamp'
  | 'event/type';

// Event actions for direct event manipulation
export type EventAction =
  | 'event/preventDefault'
  | 'event/stopPropagation';

// Core action structure
export type Action =
  | ['action/save', string[], any]
  | ['action/toggle', string[]]
  | ['action/increment', string[], number?]
  | ['action/decrement', string[], number?]
  | ['action/push', string[], any]
  | ['action/remove', string[], any]
  | ['action/merge', string[], Record<string, any>]
  | ['action/reset', string[]?]
  | ['action/batch', Action[]]
  | ['action/event', EventAction] // New action for event handling
  | ['action/async', string, string, (AsyncConcurrencyStrategy | AsyncOptions)?, ...any[]]
  | ['action/async-prevent', string, string, ...any[]]
  | ['action/async-cancel', string, string, ...any[]]
  | ['action/async-queue', string, string, ...any[]]
  | ['action/async-debounce', string, string, number?, ...any[]]
  // Machine actions
  | ['machine/transition', string, string, ...Action[]]
  | ['machine/transition-if', string, string, Action[], Action[]]
  | ['machine/force', string, string, ...Action[]]
  | ['machine/sequence', string, Array<{mode: string, actions?: Action[]}>]
  | ['machine/retry', string, string, number, Action[]]
  | ['machine/delay', string, string, number, Action[]];

// Async operation state
export interface AsyncOperation {
  id: string;
  status: 'idle' | 'loading' | 'success' | 'error' | 'cancelled';
  data?: any;
  error?: string;
  startTime?: number;
  endTime?: number;
  strategy?: AsyncConcurrencyStrategy;
  abortController?: AbortController;
}

// Async handler type
export type AsyncHandler = (...args: any[]) => Promise<any>;

// Async handlers collection
export interface AsyncHandlers {
  [key: string]: AsyncHandler;
}

// FSM Types
export interface StateDefinition {
  allowedTransitions: string[];
  onEnter?: Action[];
  onExit?: Action[];
  invariants?: (state: any) => string | null; // Return error message if invalid
}

export interface StateMachineDefinition {
  name: string;
  initialState: string;
  states: Record<string, StateDefinition>;
}

export interface TransitionResult {
  allowed: boolean;
  error?: string;
  newMode: string;
  sideEffects?: Action[];
}

// FSM Validator class
export class StateMachineValidator {
  private machines: Map<string, StateMachineDefinition> = new Map();

  constructor(machines: StateMachineDefinition[]) {
    machines.forEach(machine => {
      this.machines.set(machine.name, machine);
    });
  }

  /**
   * Validate a state transition and return transition details
   */
  validateTransition(
    machineName: string, 
    currentState: any, 
    fromMode: string, 
    toMode: string
  ): TransitionResult {
    const machine = this.machines.get(machineName);
    
    if (!machine) {
      return {
        allowed: false,
        error: `Unknown state machine: ${machineName}`,
        newMode: fromMode
      };
    }

    const currentStateDefinition = machine.states[fromMode];
    const targetStateDefinition = machine.states[toMode];

    if (!currentStateDefinition) {
      return {
        allowed: false,
        error: `Invalid current state: ${fromMode}`,
        newMode: fromMode
      };
    }

    if (!targetStateDefinition) {
      return {
        allowed: false,
        error: `Invalid target state: ${toMode}`,
        newMode: fromMode
      };
    }

    // Check if transition is allowed
    if (!currentStateDefinition.allowedTransitions.includes(toMode)) {
      return {
        allowed: false,
        error: `Invalid transition from ${fromMode} to ${toMode}. Allowed: [${currentStateDefinition.allowedTransitions.join(', ')}]`,
        newMode: fromMode
      };
    }

    // Check target state invariants
    if (targetStateDefinition.invariants) {
      // Create hypothetical state with new mode
      const hypotheticalState = {
        ...currentState,
        [machineName]: {
          ...currentState[machineName],
          mode: toMode
        }
      };

      const invariantError = targetStateDefinition.invariants(hypotheticalState);
      if (invariantError) {
        return {
          allowed: false,
          error: `State invariant violation: ${invariantError}`,
          newMode: fromMode
        };
      }
    }

    // Collect side effects
    const sideEffects: Action[] = [];

    // Add onExit actions from current state
    if (currentStateDefinition.onExit) {
      sideEffects.push(...currentStateDefinition.onExit);
    }

    // Add onEnter actions for target state
    if (targetStateDefinition.onEnter) {
      sideEffects.push(...targetStateDefinition.onEnter);
    }

    return {
      allowed: true,
      newMode: toMode,
      sideEffects: sideEffects.length > 0 ? sideEffects : undefined
    };
  }

  /**
   * Get allowed transitions from current state
   */
  getAllowedTransitions(machineName: string, currentMode: string): string[] {
    const machine = this.machines.get(machineName);
    if (!machine || !machine.states[currentMode]) {
      return [];
    }
    return machine.states[currentMode].allowedTransitions;
  }

  /**
   * Check if a specific transition is valid
   */
  canTransition(machineName: string, currentState: any, fromMode: string, toMode: string): boolean {
    const result = this.validateTransition(machineName, currentState, fromMode, toMode);
    return result.allowed;
  }
}

// Machine execution context
export interface MachineExecutionContext {
  fsmValidator?: StateMachineValidator;
  getCurrentState?: () => any;
  scheduleDelayedAction?: (action: Action, delayMs: number) => void;
  retryTracker?: Map<string, number>;
}

// Form field structure (for global state)
export interface FormField {
  value: string;
  validating?: boolean;
}

// Generic UI component props
export interface UIComponentProps {
  id?: string;
  class?: string;
  actions?: Action[];
  inputActions?: Action[];
  blurActions?: Action[];
  clickActions?: Action[];
  changeActions?: Action[];
}

// Date input props
export interface DateInputProps extends UIComponentProps {
  placeholder: string;
  value: string;
  message?: string;
  error?: boolean;
  label?: string;
}

// Button props
export interface ButtonProps extends UIComponentProps {
  text: string;
  enabled?: boolean;
}

// Generic state type
export type AppState = Record<string, any>;

// Event extraction context
export interface EventExtractionContext {
  event?: React.SyntheticEvent;
  target?: HTMLElement;
}

// Hook options
export interface LocalActionsOptions<T> {
  initialState: T;
  asyncHandlers?: AsyncHandlers;
}

// Store subscription callback
export type StoreSubscriptionCallback<T> = (state: T) => void;

// Store unsubscribe function
export type StoreUnsubscribe = () => void;