// types.ts - Complete types including FSM support

// Action discriminator derived from the Action tuple union below. Single
// source of truth — adding a new variant to `Action` automatically extends
// this. Previously a hand-maintained literal union, which silently drifted
// when machine actions were added.
export type ActionType = Action[0];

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
  | 'event/type'
  // The handler's own arguments, for callbacks that aren't DOM events
  // (`onSelect('public')`, `onChange(value, meta)`). `event/arg` is the
  // first; `event/arg.N` is the Nth (0-based).
  | 'event/arg'
  | `event/arg.${number}`;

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
  | ['action/delete', string[]]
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

// Action bindings — see ADR 0021 (Phase 1) and ADR 0022 (Phase 2).
// A binding is either a static action list or a factory that receives
// per-instance `params` and returns one. The factory form covers parameterised
// cases (e.g. delete-todo by id) without exploding the bindings record into
// one entry per instance.
// Factories also receive the handler's call arguments after `params`, so a
// non-DOM callback (`onSelect(tab)`) can be read without a placeholder.
export type ActionBinding<P = any> =
  | Action[]
  | ((params: P, ...args: any[]) => Action[]);
// Per-event map. Keys are event names ('onChange', 'onClick', ...).
export type EventBindingMap = Record<string, ActionBinding>;
// Machine-rooted entry: behaviour grouped by current machine mode. Reads
// like the FSM definition itself. `default` covers modes not enumerated in
// `modes`. Discriminator is the presence of `machine` at the entry root.
export interface MachineRootedBindingEntry {
  machine: string;
  modes: Record<string, EventBindingMap>;
  default?: EventBindingMap;
}
// A bindings entry is either a flat event map (Phase 1) or a machine-rooted
// shape (Phase 2). Components consume both transparently via `useBoundActions`.
// Machine-rooted goes first in the union so TS narrows via the `machine`
// discriminator before falling through to the index-signature event map.
export type BindingEntry = MachineRootedBindingEntry | EventBindingMap;
// Full bindings record, keyed by component-or-action id.
export type BindingsRecord = Record<string, BindingEntry>;

// FSM Types
export interface StateDefinition {
  allowedTransitions: string[];
  onEnter?: Action[];
  onExit?: Action[];
  invariants?: (state: any) => string | null; // Return error message if invalid
}

export interface StateMachineDefinition {
  name: string;
  /**
   * Mode used when state has no `state[name].mode` yet. A mode present in
   * state (seeded or hydrated) always takes precedence.
   */
  initialState: string;
  states: Record<string, StateDefinition>;
}

export interface TransitionResult {
  allowed: boolean;
  error?: string;
  newMode: string;
  sideEffects?: Action[];
}

// Validator implementation lives in `./core/fsm` (runtime code shouldn't sit
// in a types file). Re-exported below so consumers of `'./types'` see no
// change; `import type` here gives us the type reference for the field on
// MachineExecutionContext without creating a runtime import cycle.
import type { StateMachineValidator } from './core/fsm.js';
export { StateMachineValidator } from './core/fsm.js';

// Machine execution context
export interface MachineExecutionContext {
  fsmValidator?: StateMachineValidator;
  getCurrentState?: () => any;
  scheduleDelayedAction?: (action: Action, delayMs: number) => void;
  /**
   * Run `fn` after `delayMs` on a timer the provider owns (cleared on
   * unmount). Used for `machine/delay` and `machine/retry` backoff; falls
   * back to `setTimeout` when absent.
   */
  scheduleCallback?: (fn: () => void, delayMs: number) => void;
  retryTracker?: Map<string, number>;
  /**
   * Per-machine count of committed mode changes. A machine timer only fires
   * if the count is unchanged since it was scheduled, i.e. the machine is
   * still in the state visit that scheduled it (ADR 0025).
   */
  modeEpochs?: Map<string, number>;
  /**
   * Apply a sync action to a state value without committing it (the shared
   * `applyAction` reducer). `machine/sequence` uses it to project each step's
   * sync writes so later steps' invariants see them; without it, every step
   * validates against the starting state (ADR 0012).
   */
  projectAction?: (state: any, action: Action) => any;
}

// Form field structure (for global state)
/** @deprecated Unused by the library and its examples. Define your own component props. */
export interface FormField {
  value: string;
  validating?: boolean;
}

// Generic UI component props
/** @deprecated Unused by the library and its examples. Define your own component props. */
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
/** @deprecated Unused by the library and its examples. Define your own component props. */
export interface DateInputProps extends UIComponentProps {
  placeholder: string;
  value: string;
  message?: string;
  error?: boolean;
  label?: string;
}

// Button props
/** @deprecated Unused by the library and its examples. Define your own component props. */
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