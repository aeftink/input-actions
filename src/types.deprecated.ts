// Action types
export type ActionType =
  | "action/save"
  | "action/toggle"
  | "action/increment"
  | "action/decrement"
  | "action/push"
  | "action/remove"
  | "action/merge"
  | "action/reset"
  | "action/batch"
  | "action/async"
  | "action/async-prevent"
  | "action/async-cancel"
  | "action/async-queue"
  | "action/async-debounce"
  | "action/event"
  | "machine/transition"
  | "machine/transition-if"
  | "machine/force"
  | "machine/sequence"
  | "machine/retry"
  | "machine/delay";

// Async concurrency strategies
export type AsyncConcurrencyStrategy =
  | "allow"
  | "prevent"
  | "cancel"
  | "queue"
  | "debounce";

// Event placeholders for late binding
export type EventPlaceholder =
  | "event/target.value"
  | "event/target.checked"
  | "event/target.selectedIndex"
  | "event/target.files"
  | "event/key"
  | "event/keyCode"
  | "event/clientX"
  | "event/clientY"
  | "event/preventDefault"
  | "event/stopPropagation"
  | "event/target.dataset"
  | "event/timestamp"
  | "event/type";

// Event actions for direct event manipulation
export type EventAction = "event/preventDefault" | "event/stopPropagation";

// Core action structure
type SyncAction =
  | ["action/save", string[], any]
  | ["action/toggle", string[]]
  | ["action/increment", string[], number?]
  | ["action/decrement", string[], number?]
  | ["action/push", string[], any]
  | ["action/remove", string[], any]
  | ["action/merge", string[], Record<string, any>]
  | ["action/reset", string[]?]
  | ["action/batch", Action[]]
  | ["action/event", EventAction];

type AsyncAction =
  | ["action/async", string, string, AsyncConcurrencyStrategy?, ...any[]]
  | ["action/async-prevent", string, string, ...any[]]
  | ["action/async-cancel", string, string, ...any[]]
  | ["action/async-queue", string, string, ...any[]]
  | ["action/async-debounce", string, string, number?, ...any[]];

export type CoreAction = SyncAction | AsyncAction;

type MachineAction =
  | ["machine/transition", string, string, ...CoreAction[]]
  | ["machine/transition-if", string, string, CoreAction[], CoreAction[]]
  | ["machine/force", string, string, ...CoreAction[]]
  | [
      "machine/sequence",
      string,
      Array<{ mode: string; actions?: CoreAction[] }>,
    ]
  | ["machine/retry", string, string, number, CoreAction[]]
  | ["machine/delay", string, string, number, CoreAction[]];

export type Action = SyncAction | AsyncAction | MachineAction;

// Async operation state
export interface AsyncOperation {
  id: string;
  status: "idle" | "loading" | "success" | "error" | "cancelled";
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

// Machine execution context
export interface MachineExecutionContext {
  fsmValidator?: StateMachineValidator;
  getCurrentState?: () => any;
  scheduleDelayedAction?: (action: Action, delayMs: number) => void;
  retryTracker?: Map<string, number>;
}

// FSM validator interface (from previous artifacts)
export interface StateMachineValidator {
  validateTransition(
    machineName: string,
    currentState: any,
    fromMode: string,
    toMode: string,
  ): {
    allowed: boolean;
    error?: string;
    newMode: string;
    sideEffects?: CoreAction[];
  };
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
