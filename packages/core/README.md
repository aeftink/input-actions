# @input-actions/core

Stateless, data-driven state management for React. Every state change is a tuple, not a callback.

This package holds the executor, hooks, state machines, `SimpleStore`, and the action vocabulary. Each adapter lives in its own scoped package — `@input-actions/redux`, `@input-actions/zustand`, `@input-actions/jotai`, `@input-actions/thi-ng`.

## Why

Most React state management gives you imperative knobs — `setState`, `dispatch(action)`, async handlers wired to onClick. This library inverts that: every state change is a piece of data you can pass around, batch, log, replay, or fire from config.

```tsx
// Instead of:
<input onChange={(e) => setState(prev => ({ ...prev, name: e.target.value }))} />

// Write:
<input onChange={(e) => executeActions([
  ['action/save', ['name'], 'event/target.value']
], e)} />
```

The same action syntax works for local component state, global stores (Redux/Zustand/Jotai/Simple), async operations with concurrency control, and state machines.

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

## Local state — `useLocalActions`

Component-local state with the full action API.

```tsx
import { useLocalActions } from 'input-actions';

function Form() {
  const { state, dispatch, executeActions } = useLocalActions({
    name: '',
    email: '',
  });

  return (
    <form>
      <input
        value={state.name}
        onChange={(e) => executeActions([
          ['action/save', ['name'], 'event/target.value']
        ], e)}
      />
      <input
        value={state.email}
        onChange={(e) => dispatch(['action/save', ['email'], e.target.value])}
      />
      <button type="button" onClick={() => dispatch(['action/reset'])}>
        Reset
      </button>
    </form>
  );
}
```

Two ways to dispatch. `dispatch(action)` runs one action. `executeActions(actions, event)` runs an array and resolves event placeholders like `'event/target.value'` against the supplied event.

## Global state — `StoreProvider`

For state shared across components.

```tsx
import {
  StoreProvider,
  createSimpleStore,
  useStore,
  useDispatch,
} from 'input-actions';

const store = createSimpleStore({ count: 0, _async: {} });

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
  const count = useStore<typeof store, number>(s => s.count);
  const dispatch = useDispatch();

  return (
    <>
      <span>{count}</span>
      <button onClick={() => dispatch(['action/increment', ['count'], 1])}>+</button>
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

For array dispatches with event placeholders, the global equivalent of the local hook's `executeActions` is `useExecuteActions()`:

```tsx
const executeActions = useExecuteActions();
// ...
onChange={(e) => executeActions([
  ['action/save', ['query'], 'event/target.value']
], e)}
```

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

Async handlers receive your args plus a final `{ signal }` for AbortController:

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
import { StateMachineDefinition } from 'input-actions';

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
import {
  createSimpleStore,
  createReduxStore,
  createZustandStore,
  createJotaiStore,
  createThingStore,
} from 'input-actions';

const simple = createSimpleStore({ count: 0, _async: {} });
const redux = await createReduxStore({ count: 0, _async: {} });    // async
const zustand = await createZustandStore({ count: 0, _async: {} }); // async
const jotai = await createJotaiStore({ count: 0, _async: {} });    // async
const thing = await createThingStore({ count: 0, _async: {} }, { history: true }); // async, with undo/redo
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

Inside `executeActions(actions, event)`, string args starting with `'event/'` are replaced with event data:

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
onChange={(e) => executeActions([
  ['action/save', ['name'], 'event/target.value']
], e)}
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
const { state, dispatch } = useLocalActions(initialState);

// After:
const state = useStore<AppState>();
const dispatch = useDispatch();
```

## TypeScript

```tsx
import { Action, AsyncOptions, StateMachineDefinition } from 'input-actions';

const update: Action = ['action/save', ['count'], 42];
```

The `Action` union covers every variant. `ActionType` is an alias for `Action[0]` (the discriminator).

## Examples

Four runnable examples in `examples/`:

| | Demonstrates |
|---|---|
| `basic-form/` | Local actions, async validation, debounced auto-save |
| `global-state/` | Multi-tab dashboard, three store backends side-by-side |
| `redux/` | Project management with Redux Toolkit + DevTools |
| `chat-cart/` | Two machines + a local form; the FSM/normalize pattern |
| `jotai/` | input-actions sharing a Jotai store with `atomWithStorage` for free persistence |
| `thing/` | thi.ng adapter with built-in undo/redo via `History` |
| `mobx/` | MobX adapter with `autorun` / `reaction` observing state outside React |

Each is a Vite app:

```sh
cd examples/chat-cart && npm install && npm run dev
```

## License

MIT
