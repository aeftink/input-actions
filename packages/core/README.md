# @input-actions/core

Stateless, data-driven state management for React. Every state change is a tuple, not a callback.

This package holds the executor, hooks, state machines, `SimpleStore`, and the action vocabulary. Each adapter lives in its own scoped package — `@input-actions/redux`, `@input-actions/zustand`, `@input-actions/jotai`, `@input-actions/thi-ng`.

## Why

Most React state management gives you imperative knobs — `setState`, `dispatch(action)`, async handlers wired to onClick. This library inverts that: every state change is a piece of data you can pass around, batch, log, replay, or fire from config.

```tsx
// Instead of:
<input onChange={(e) => setState(prev => ({ ...prev, name: e.target.value }))} />

// Write:
<input onChange={actions(['action/save', ['name'], 'event/target.value'])} />
```

The same action syntax works for local component state, global stores (Redux/Zustand/Jotai/Simple), async operations with concurrency control, and state machines.

### Flows: machines and bindings

The same idea scales to flows. A state machine says which modes exist and what each one does on entry. Bindings say what each control does in each mode. Components only render the handlers they're given:

```tsx
const orderMachine: StateMachineDefinition = {
  name: 'order',
  initialState: 'editing',
  states: {
    editing: { allowedTransitions: ['submitting'] },
    submitting: {
      allowedTransitions: ['confirmed', 'failed'],
      // Entering the mode starts the request. Its outcome picks the next mode.
      onEnter: [['action/async', 'placeOrder', 'placeOrder', {
        onSuccess: [['machine/transition', 'order', 'confirmed']],
        onError: [['machine/transition', 'order', 'failed']],
      }]],
    },
    failed: { allowedTransitions: ['submitting', 'editing'] },
    confirmed: { allowedTransitions: [] },
  },
};

// What each control does depends on the mode, and it's all declared here.
const bindings = defineBindings({
  'order.controls': {
    machine: 'order',
    modes: {
      editing: { onSubmit: [['machine/transition', 'order', 'submitting']] },
      // `submitting` has no entry, so no buttons while the request is in flight.
      failed: {
        onRetry: [['machine/transition', 'order', 'submitting']],
        onEdit: [['machine/transition', 'order', 'editing']],
      },
      confirmed: { onNewOrder: [['action/reset']] },
    },
  },
});

function OrderControls() {
  const on = useBoundActions('order.controls');
  return (
    <>
      {on.onSubmit && <button onClick={on.onSubmit}>Place order</button>}
      {on.onRetry && <button onClick={on.onRetry}>Try again</button>}
      {on.onEdit && <button onClick={on.onEdit}>Edit order</button>}
      {on.onNewOrder && <button onClick={on.onNewOrder}>New order</button>}
    </>
  );
}
```

```tsx
const store = createSimpleStore({ order: { mode: 'editing' }, _async: {} });

<StoreProvider
  store={store}
  stateMachines={[orderMachine]}
  bindings={bindings}
  asyncHandlers={{ placeOrder: ({ signal }) => fetch('/api/orders', { method: 'POST', signal }) }}
>
  <OrderControls />
</StoreProvider>
```

The component never reads the mode or calls an API. Double submits can't happen, because the submit handler doesn't exist while the request is in flight. A transition the machine doesn't allow is blocked. The whole flow is data you can read in one place, log and test. See [machine-rooted bindings](https://github.com/aeftink/input-actions/blob/main/decisions/0022-machine-rooted-bindings.md) and the [bindings guide](https://aeftink.github.io/input-actions/quickstart/bindings/).

## Features

- **Same actions, local or global** — `useLocalActions` and `StoreProvider` accept identical tuples
- **Five async strategies** — `allow`, `prevent`, `cancel`, `queue`, `debounce`
- **State machines built in** — FSM validation, onEnter/onExit, retries, delayed transitions
- **Store adapter optional** — Simple (zero-dep), Redux Toolkit, Zustand, Jotai
- **TypeScript-first**

## Install

```sh
npm install @input-actions/core
```

Adapter packages — install each alongside its underlying library:

```sh
npm install @input-actions/redux  @reduxjs/toolkit
npm install @input-actions/zustand zustand
npm install @input-actions/jotai   jotai
npm install @input-actions/thi-ng  @thi.ng/atom    # built-in undo/redo
npm install @input-actions/mobx    mobx            # autorun/reaction outside React
```

Size, minified and gzipped: about 6–7 kB for a typical app, whether it uses `useLocalActions` or `StoreProvider` with `useStore`, and 10 kB for every export. Each adapter adds under 1 kB.

Works in React Native too: read input from callbacks like `onChangeText` with `event/arg` instead of `event/target.value`. See [React Native](https://aeftink.github.io/input-actions/guides/react-native/).

## Local state — `useLocalActions`

Component-local state with the full action API.

```tsx
import { useLocalActions } from '@input-actions/core';

function Form() {
  const { state, actions } = useLocalActions({
    name: '',
    email: '',
  });

  return (
    <form>
      <input
        value={state.name}
        onChange={actions(['action/save', ['name'], 'event/target.value'])}
      />
      <input
        value={state.email}
        onChange={actions(['action/save', ['email'], 'event/target.value'])}
      />
      <button type="button" onClick={actions(['action/reset'])}>
        Reset
      </button>
    </form>
  );
}
```

`actions(...)` builds an event handler. Pass one tuple, or an array of tuples to run in order. Event placeholders like `'event/target.value'` are read from the event the handler receives. Outside an event handler, `dispatch(action)` runs a single action directly.

## Global state — `StoreProvider`

For state shared across components.

```tsx
import {
  StoreProvider,
  createSimpleStore,
  useStore,
  useActions,
} from '@input-actions/core';

const initialState = { count: 0, _async: {} };
type AppState = typeof initialState;
const store = createSimpleStore(initialState);

function App() {
  return (
    <StoreProvider store={store}>
      <Counter />
    </StoreProvider>
  );
}

function Counter() {
  // Narrow subscription: re-renders only when state.count changes, not on
  // every dispatch. Pass no selector to subscribe to all state changes.
  const count = useStore<AppState, number>(s => s.count);
  const actions = useActions();

  return (
    <>
      <span>{count}</span>
      <button onClick={actions(['action/increment', ['count'], 1])}>+</button>
    </>
  );
}
```

`useStore` accepts an optional selector and an `isEqual` function:

```tsx
const state = useStore<AppState>();                      // full state, re-render on any change
const name  = useStore<AppState, string>(s => s.user.name); // narrowed; Object.is equality
const items = useStore<AppState, CartItem[]>(s => s.cart.items, shallowEqual);
```

Default equality is `Object.is`, matching `useSelector` from react-redux. Use a custom `isEqual` (e.g., shallow equal) when the selector returns derived objects or arrays that need value-equality semantics.

The `_async: {}` slice in initial state holds async operation metadata. Required for Redux/Zustand/Jotai adapters that pre-allocate state shape; SimpleStore creates it lazily but the explicit form is clearer.

`useActions()` is the global counterpart of the local hook's `actions`, with the same single-tuple and array forms:

```tsx
const actions = useActions();
// ...
<form onSubmit={actions([
  ['action/event', 'event/preventDefault'],
  ['action/async-prevent', 'submit', 'submitForm'],
])}>
```

`useDispatch()` returns `dispatch` for code outside event handlers, such as effects.

## Action reference

Every action is a tuple: `[type, ...args]`. `path` is a `string[]`; intermediate objects are created on save when missing.

### Sync

```tsx
['action/save', path, value]            // Replace value at path
['action/merge', path, partialObject]   // Shallow merge into object at path
['action/toggle', path]                 // Flip boolean
['action/increment', path, amount?]     // amount defaults to 1
['action/decrement', path, amount?]
['action/push', path, item]             // Append to array
['action/remove', path, item]           // Remove first matching item by ===
['action/reset', path?]                 // Reset path to initial; no arg = full reset
['action/batch', actions]               // Run a list of actions
['action/event', 'event/preventDefault' | 'event/stopPropagation']
```

### Async

```tsx
// Dedicated forms — strategy baked into the action type.
['action/async-prevent',  opId, handlerName, ...args]
['action/async-cancel',   opId, handlerName, ...args]
['action/async-queue',    opId, handlerName, ...args]
['action/async-debounce', opId, handlerName, delayMs?, ...args]

// Unified form. Slot 3 is strategy string OR options bag OR omitted.
['action/async', opId, handlerName, strategy?, ...args]
['action/async', opId, handlerName, {
  strategy: 'cancel',
  delay: 300,              // for 'debounce' strategy
  onSuccess: [...actions],
  onError:   [...actions],
}, ...args]
```

| Strategy | Behavior when an op with the same `opId` is already in flight |
|---|---|
| `allow` (default) | Run in parallel — independent records per call |
| `prevent` | Ignore new dispatches until the in-flight one completes |
| `cancel` | Abort the in-flight controller, start fresh. Also drops any queued backlog. |
| `queue` | Enqueue; drains in order as each completes. |
| `debounce` | Reset the timer; fire once after `delay` ms of quiet. |

### Machine

```tsx
['machine/transition',    machineName, targetMode, ...sideEffects]
['machine/transition-if', machineName, targetMode, successActions, fallbackActions]
['machine/force',         machineName, targetMode, ...sideEffects]   // bypasses validation
['machine/sequence',      machineName, [{ mode, actions? }, ...]]
['machine/retry',         machineName, targetMode, maxRetries, retryActions]
['machine/delay',         machineName, targetMode, delayMs, delayedActions]
```

## Async operations

The framework tracks async lifecycle in `state._async[operationId]`. Each record holds `{ id, status, data?, error?, startTime, endTime?, strategy }`.

### Reading status

Two read APIs, depending on scope.

**Plural — `useAsyncOperations`** for multi-op observers (header spinners, in-flight lists):

```tsx
const {
  isLoading, hasError, getError, getData, getAsyncOp,
  clear, clearAll,
} = useAsyncOperations();

isLoading('submit')   // boolean
getData('search')     // any | undefined
clear('submit')       // remove one record
clearAll()            // wipe the whole slice
```

`useLocalActions` exposes the same fields directly on its return value.

**Singular — `useAsyncOperation(opId, options?)`** for single-op components:

```tsx
const search = useAsyncOperation('user-search');
search.isLoading
search.data
search.error
search.status         // 'loading' | 'success' | 'error' | 'cancelled' | undefined
search.clear()
```

The singular hook **auto-clears its slot on unmount** by default (`clearOnUnmount: true`). The `_async` slice is request lifecycle metadata, not a data cache — response data should live in your normalized domain shape (see below). If multiple components watch the same op, pass `{ clearOnUnmount: false }` on all but the owner.

### Normalizing data

Async handlers receive your args plus a final `{ signal, getState }`: an `AbortSignal` for cancellation, and a function that returns the current state, for reading what to send:

```tsx
const asyncHandlers = {
  loadUser: async (id: string, { signal }: { signal: AbortSignal }) => {
    const data = await fetch(`/api/users/${id}`, { signal }).then(r => r.json());
    return {
      data,
      successActions: [['action/save', ['users', id], data]],
    };
  },
};
```

Two ways to declare follow-up actions:

**Handler-returned `successActions` / `errorActions`** — the handler shapes the actions based on the result. Useful when the follow-up depends on the response payload.

**Action-level `onSuccess` / `onError`** — declared at the dispatch site, keeps the handler pure:

```tsx
dispatch(['action/async', `load-${id}`, 'loadUser', {
  strategy: 'prevent',
  onSuccess: [['machine/transition', 'profile', 'loaded']],
  onError:   [['action/save', ['errorBanner'], 'Failed to load']],
}, id]);
```

Both fire if both present — `onSuccess` first, then `successActions`.

## State machines

Define machines, pass them to the provider, dispatch transitions like any other action.

```tsx
import type { StateMachineDefinition } from '@input-actions/core';

const chatMachine: StateMachineDefinition = {
  name: 'chat',
  initialState: 'idle',
  states: {
    idle:    { allowedTransitions: ['sending'] },
    sending: { allowedTransitions: ['idle', 'error'] },
    error: {
      allowedTransitions: ['sending', 'idle'],
      onEnter: [['action/save', ['errorBannerShown'], true]],
      onExit:  [['action/save', ['errorBannerShown'], false]],
    },
  },
};

<StoreProvider store={store} stateMachines={[chatMachine]}>
  ...
</StoreProvider>
```

Machine state lives at `state[name].mode` — your initial state must include the slice (e.g., `chat: { mode: 'idle' }`).

Introspect the current machine state:

```tsx
const machine = useStateMachine('chat');
machine.currentMode               // 'sending'
machine.allowedTransitions        // ['idle', 'error']
machine.canTransitionTo('idle')   // true
machine.validateTransition('idle') // { allowed: true, ... }
```

Invalid transitions are blocked and write an error to `state[name].error` instead of throwing. `useLocalActions` accepts a third arg `stateMachines: StateMachineDefinition[]` and exposes the same introspection via `getMachine(name)`.

## Store adapters

```tsx
import { createSimpleStore } from '@input-actions/core';
import { createReduxStoreSync } from '@input-actions/redux';
import { createZustandStoreSync } from '@input-actions/zustand';
import { createJotaiStoreSync } from '@input-actions/jotai';
import { createThingStoreSync } from '@input-actions/thi-ng';
import { createMobxStoreSync } from '@input-actions/mobx';

const initial = { count: 0, _async: {} };
const simple = createSimpleStore(initial);
const redux = createReduxStoreSync(initial);
const zustand = createZustandStoreSync(initial);
const jotai = createJotaiStoreSync(initial);
const thing = createThingStoreSync(initial, { history: true }); // with undo/redo
const mobx = createMobxStoreSync(initial);
```

| Adapter | Dependencies | Use when |
|---|---|---|
| Simple | None | Smallest footprint, no devtools needed |
| Redux | `@reduxjs/toolkit` | Redux DevTools time-travel, ecosystem integration |
| Zustand | `zustand` | Lightweight runtime |
| Jotai | `jotai` | Sharing a Jotai store with other app code, Jotai-ecosystem add-ons |
| thi.ng | `@thi.ng/atom` | Built-in undo/redo via `History`; functional Atom/Cursor/View ecosystem |
| MobX | `mobx` | `autorun` / `reaction` / `computed` observing state outside React |

`StoreProvider` accepts any of them — adapters share the action surface (`applyAction`), so application code doesn't change. The Jotai adapter wraps state in a single root atom; it does not decompose paths into per-field atoms (the action protocol is path-based, not atom-based). The thi.ng adapter exposes `undo()` / `redo()` / `canUndo()` / `canRedo()` / `clearHistory()` as extension methods when constructed with `{ history: true }`.

## Event placeholders

In a handler built with `actions(...)`, string args starting with `'event/'` are replaced with event data:

- `'event/target.value'`
- `'event/target.checked'`
- `'event/target.selectedIndex'`
- `'event/target.files'`
- `'event/target.dataset'`
- `'event/key'`
- `'event/keyCode'`
- `'event/clientX'` / `'event/clientY'`
- `'event/timestamp'`
- `'event/type'`

```tsx
onChange={actions(['action/save', ['name'], 'event/target.value'])}
```

Direct event manipulation:

```tsx
['action/event', 'event/preventDefault']
['action/event', 'event/stopPropagation']
```

## Local vs global

`useLocalActions` for state that belongs to one component (form drafts, expand/collapse, ephemeral UI). When multiple components read or mutate the same state, lift to the store.

The action tuples don't change — moving from local to global is a one-component refactor:

```tsx
// Before:
const { state, actions } = useLocalActions(initialState);

// After:
const state = useStore<AppState>();
const actions = useActions();
```

## TypeScript

```tsx
import type { Action, AsyncOptions, StateMachineDefinition } from '@input-actions/core';

const update: Action = ['action/save', ['count'], 42];
```

The `Action` union covers every variant. `ActionType` is an alias for `Action[0]` (the discriminator).

## Examples

Runnable examples live in the repo's [`examples/`](https://github.com/aeftink/input-actions/tree/main/examples) folder:

| | Demonstrates |
|---|---|
| `basic-form/` | Local actions, async validation, debounced auto-save |
| `global-state/` | Multi-tab dashboard, three store backends side-by-side |
| `redux/` | Project management with Redux Toolkit + DevTools |
| `chat-cart/` | Two machines + a local form; the FSM/normalize pattern |
| `jotai/` | input-actions sharing a Jotai store with `atomWithStorage` for free persistence |
| `thing/` | thi.ng adapter with built-in undo/redo via `History` |
| `mobx/` | MobX adapter with `autorun` / `reaction` observing state outside React |

Each is a Vite app in the pnpm workspace:

```sh
pnpm install
pnpm --filter input-actions-chat-cart-example dev
```

## License

MIT
