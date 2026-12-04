// types.ts - Complete types including FSM support

// Derived from the Action union, so a new variant extends it automatically.
/** The first element of every {@link Action}: `'action/save'`, `'machine/transition'`, … */
export type ActionType = Action[0];

/**
 * What `action/async` does when its operation id is already running:
 *
 * - `allow`: start another call alongside it.
 * - `prevent`: ignore the new call.
 * - `cancel`: abort the running call and start the new one.
 * - `queue`: start the new call after the running ones finish, in order.
 * - `debounce`: start only after the calls stop for `delay` ms, then
 *   abort the previous call if it's still running.
 */
export type AsyncConcurrencyStrategy =
  | 'allow'
  | 'prevent'
  | 'cancel'
  | 'queue'
  | 'debounce';

/**
 * Options accepted in the strategy slot of `action/async`, to declare
 * follow-up actions at the call site instead of returning them from the
 * handler.
 */
export interface AsyncOptions {
  /** Default `'allow'`. */
  strategy?: AsyncConcurrencyStrategy;
  /** Dispatched after the handler resolves. The result is at `_async[id].data`. */
  onSuccess?: Action[];
  /** Dispatched after the handler rejects. The message is at `_async[id].error`. */
  onError?: Action[];
  /** Wait in ms for the `debounce` strategy. */
  delay?: number;
}

/**
 * Strings that stand for a value read from the triggering event when the
 * action runs, e.g. `['action/save', ['name'], 'event/target.value']`.
 */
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

/** The event methods `['action/event', …]` can call. */
export type EventAction =
  | 'event/preventDefault'
  | 'event/stopPropagation';

/**
 * A state change as data. Every hook, binding and adapter takes these tuples.
 *
 * - `action/*` (sync): `save`, `toggle`, `increment`, `decrement`, `push`,
 *   `remove`, `delete`, `merge`, `reset` and `batch` take a path into state.
 * - `action/event`: call `preventDefault` or `stopPropagation`.
 * - `action/async*`: run a named async handler under an operation id, with a
 *   {@link AsyncConcurrencyStrategy}.
 * - `machine/*`: change a machine's mode (`transition`, `transition-if`,
 *   `force`, `sequence`, `retry`, `delay`).
 *
 * The helpers (`save`, `push`, `asyncAction`, …) build the same tuples.
 * Each variant's arguments are described on the
 * {@link https://aeftink.github.io/input-actions/concepts/action-types/ | action types page}.
 */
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
  | ['action/event', EventAction]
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

/**
 * Lifecycle of one async operation, stored at `state._async[id]`. It's
 * metadata, not a cache: put the data you keep in your own state through
 * `onSuccess` or the handler's returned actions.
 */
export interface AsyncOperation {
  /** The operation id given to `action/async`. */
  id: string;
  /** `cancelled`: a newer call with the `cancel` strategy aborted it. */
  status: 'idle' | 'loading' | 'success' | 'error' | 'cancelled';
  /** The handler's resolved value. */
  data?: any;
  /** The rejection's message. */
  error?: string;
  /** `Date.now()` when the call started. */
  startTime?: number;
  /** `Date.now()` when it settled. */
  endTime?: number;
  /** The strategy the call ran with. */
  strategy?: AsyncConcurrencyStrategy;
  /** Not set by the library; the executor keeps controllers outside state. */
  abortController?: AbortController;
}

/**
 * The last argument every async handler receives, after the action's own
 * arguments.
 */
export interface AsyncHandlerContext<TState = any> {
  /** Aborted when a `cancel` strategy replaces this call or the provider or component unmounts. */
  signal: AbortSignal;
  /**
   * The current state, read when called. Use it to read what to send
   * (`getState().form`) instead of putting state in the action, where it
   * would be the value from the render that built the handler. Call it again
   * after an `await` to see changes made meanwhile.
   */
  getState: () => TState;
}

/**
 * An async function the `action/async` family calls by name. It receives the
 * action's extra arguments (placeholders resolved) followed by an
 * {@link AsyncHandlerContext} with `signal` and `getState`. Resolving with
 * `{ successActions: Action[] }` dispatches those actions after `onSuccess`.
 */
export type AsyncHandler = (...args: any[]) => Promise<any>;

/** Async handlers by name, passed to `StoreProvider` or `useLocalActions`. */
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
/** Actions for one event: a list, or a function of the component's `params` and the call's arguments. */
export type ActionBinding<P = any> =
  | Action[]
  | ((params: P, ...args: any[]) => Action[]);
// Per-event map. Keys are event names ('onChange', 'onClick', ...).
/** Event names (`onClick`, `onChange`, …) to their actions. */
export type EventBindingMap = Record<string, ActionBinding>;
// Machine-rooted entry: behaviour grouped by current machine mode. Reads
// like the FSM definition itself. `default` covers modes not enumerated in
// `modes`. Discriminator is the presence of `machine` at the entry root.
/** A binding whose events depend on a machine's current mode (ADR 0022). */
export interface MachineRootedBindingEntry {
  /** The machine whose mode picks the event map. */
  machine: string;
  /** An event map per mode. */
  modes: Record<string, EventBindingMap>;
  /** Used in modes not listed in `modes`. Without it, those modes have no handlers. */
  default?: EventBindingMap;
}
// A bindings entry is either a flat event map (Phase 1) or a machine-rooted
// shape (Phase 2). Components consume both transparently via `useBoundActions`.
// Machine-rooted goes first in the union so TS narrows via the `machine`
// discriminator before falling through to the index-signature event map.
/** One entry of a bindings record: a plain event map or a machine-rooted one. */
export type BindingEntry = MachineRootedBindingEntry | EventBindingMap;
// Full bindings record, keyed by component-or-action id.
/** Bindings by id, as passed to `defineBindings` and read with `useBoundActions(id)`. */
export type BindingsRecord = Record<string, BindingEntry>;

/** One mode of a {@link StateMachineDefinition}. */
export interface StateDefinition {
  /** Modes this one can move to. `[]` makes it final. */
  allowedTransitions: string[];
  /** Run after entering this mode. */
  onEnter?: Action[];
  /** Run when leaving this mode, before the next mode's `onEnter`. */
  onExit?: Action[];
  /** Checked before entering this mode: return an error message to reject the transition, or null to allow it. */
  invariants?: (state: any) => string | null;
}

/** A finite state machine. Its mode lives at `state[name].mode`. */
export interface StateMachineDefinition {
  /** Also the key of its slice of state. */
  name: string;
  /**
   * Mode used when state has no `state[name].mode` yet. A mode present in
   * state (seeded or hydrated) always takes precedence.
   */
  initialState: string;
  /** Every mode, by name. */
  states: Record<string, StateDefinition>;
}

/** The outcome of checking a transition. */
export interface TransitionResult {
  /** Whether the transition would be accepted. */
  allowed: boolean;
  /** Why it was rejected. */
  error?: string;
  /** The target mode if allowed, otherwise the current one. */
  newMode: string;
  /** The `onExit` and `onEnter` actions the transition would run. */
  sideEffects?: Action[];
}

// Validator implementation lives in `./core/fsm` (runtime code shouldn't sit
// in a types file). Re-exported below so consumers of `'./types'` see no
// change; `import type` here gives us the type reference for the field on
// MachineExecutionContext without creating a runtime import cycle.
import type { StateMachineValidator } from './core/fsm.js';
export { StateMachineValidator } from './core/fsm.js';

/** @deprecated Internal: what the executor needs to run machine actions. */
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

/** Any state object. Use your own state type where you can. */
export type AppState = Record<string, any>;

/** @deprecated Unused by the library. */
export interface EventExtractionContext {
  event?: React.SyntheticEvent;
  target?: HTMLElement;
}

/** @deprecated Unused: `useLocalActions` takes positional arguments. */
export interface LocalActionsOptions<T> {
  initialState: T;
  asyncHandlers?: AsyncHandlers;
}

/** @deprecated Unused. See `Store['subscribe']`. */
export type StoreSubscriptionCallback<T> = (state: T) => void;

/** @deprecated Unused. See `Store['subscribe']`. */
export type StoreUnsubscribe = () => void;