# Adapters

The `Store<T>` interface is `{ getState, dispatch, subscribe }`. Each adapter implements those three methods over an underlying state library. This directory currently holds five: `SimpleAdapter`, `ReduxAdapter`, `ZustandAdapter`, `JotaiAdapter`, `ThingAdapter`. Adding a new one means implementing the three methods and routing the sync action set through the shared `applyAction`; it does not touch `executeActions`, `asyncExecutor`, `useLocalActions`, or any hook.

This document explains why the adapter pattern exists and what we get from it.

## 1. No-lock-in for consumers

A team using input-actions can:

- **Start with `SimpleStore` (zero deps)** for prototypes, tests, or small apps where Redux or Zustand would be overkill.
- **Drop into an existing Redux Toolkit codebase** without abandoning their existing reducers, devtools setup, or `react-redux` selectors. Our actions sit alongside theirs in the same store.
- **Migrate between adapters** with one line of application code changed (the `createXStore(...)` call). Every component using `useStore` / `useDispatch` is untouched.

Without adapters, the library would have to either pick one (forcing every consumer to adopt it) or invent a parallel store that competes with the consumer's existing setup.

## 2. Ecosystem hand-off, not reinvention

We don't build devtools, middleware, persistence, dehydration, or SSR primitives. Each underlying store has its own, often years ahead of what we'd write.

- **Redux DevTools** — time-travel debugging, action history, state diffs, exports/imports. Free on the Redux adapter.
- **Zustand middleware** — devtools, persist, immer, subscribe-with-selector. Free on the Zustand adapter.
- **Jotai atom families and SSR helpers** — free if we add a Jotai adapter.

The library's job is the action vocabulary and the FSM/async layers. The store's job is everything underneath. Clean handoff.

## 3. Stable boundary forces clean design

`Store<T>` is `{ getState, dispatch, subscribe }`. Any state library can implement that. The abstraction is small enough that adding a new adapter is a known, bounded task.

More importantly, the constraint shapes the API. Because actions have to work against three+ unrelated stores, the design can't sneak in Redux-only patterns or Zustand-specific tricks. That pressure surfaced:

- **Path-based actions** (`['action/save', ['user', 'name'], value]`) — works against any state shape, not just Redux's reducer model.
- **The `_async` slice convention** — works the same way regardless of adapter.
- **Handler shape `(...args, { signal }) => Promise<...>`** — adapter-agnostic; AbortController is web-platform, not store-specific.

A Redux-only version of this library would have grown to depend on `createSlice`, RTK Query, and middleware. The store-agnostic version is forced to stay leaner.

## 4. Layering of concerns

Three independent layers:

| Layer | Job | Knows about |
|---|---|---|
| **Actions** | What changes | Action tuples, paths |
| **Adapters** | Where state lives | Underlying store's API |
| **Hooks** | When React rebuilds | `useSyncExternalStore` |

Each can evolve independently. Adding selector-based subscription is a hook-layer change — no adapter or action changes. Adding `action/delete` is an action-layer change — adapters absorb it. Adding Jotai is an adapter-layer change — actions and hooks don't notice.

## 5. Local-global symmetry comes from this

`useLocalActions` is essentially "an adapter to per-component `useState`." Same `Store<T>`-shaped contract internally, same action vocabulary, same async executor, same machine context. The promise "lift from local to global is a one-component refactor" is only true because both surfaces speak to the same abstraction.

Without the adapter layer, the library would have to either re-implement local state with a different action surface, or force every user into a global store from day one. Both are worse than what we have.

## Costs

Three real costs, all manageable:

- **Code duplication across adapters.** Each implements its own version of the sync action switch — roughly 140 LoC per adapter that mostly says the same thing. The proposed `applyAction(state, action, initialState)` extraction (see Jotai-adapter discussion) is the net-delete cleanup.
- **Independent bug surfaces.** The Zustand `getSnapshot` issue and the SimpleAdapter `action/reset` bug were both adapter-specific. The parametrized `adapters.test.tsx` is the regression net — same `useStore` assertions run against every adapter.
- **Documentation surface.** Three "use whichever" options instead of one prescribed path. Friction is small; the README's adapter comparison table answers the picking question.

## When to add a new adapter

If a state-management library has a stable React integration story, holds top-level state in a way that can be read/written/subscribed to, and is reasonably popular, it's a candidate. The cost is ~150 LoC today (less after the `applyAction` extraction).

When *not* to add: libraries whose core model is incompatible with our `Store<T>` interface — pure atomic stores (Recoil, Jotai-without-a-root-atom) only fit if we wrap them in a single root atom or root selector. That's still an adapter, just a thin one; it forgoes the library's native granularity in exchange for our action vocabulary.

## The bottom line

The adapter layer is the reason this library has a reason to exist as something distinct from "write your own thin wrapper over Redux." Without it, the proposition collapses to "Redux with a different action shape," and there are already a hundred of those. With it, the proposition is "one action vocabulary, your choice of substrate."
