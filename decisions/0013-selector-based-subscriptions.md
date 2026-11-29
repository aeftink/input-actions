---
id: 0013
title: Selector-based subscriptions via useSyncExternalStoreWithSelector
status: accepted
date: 2026-05-13
supersedes: []
superseded_by: null
tags: [hooks, performance, react]
---

## Context

`useStore()` was built on React's `useSyncExternalStore`, which only compares snapshot references. Our adapters correctly return new top-level state references after every dispatch (`setValueAtPath` produces fresh objects up the chain). Combined, every subscribing component re-rendered on every dispatch — even when its slice didn't change. The same applied transitively to `useAsyncOperation`, `useAsyncOperations`, and `useStateMachine`, all of which read full state through `useStore()` underneath.

A component that reads `state.user.name` re-rendered when `state.cart.items` was pushed. For small apps invisible, for anything larger a known cliff.

## Decision

`useStore` now accepts an optional selector and equality function:

```ts
useStore<TState, Selected>(
  selector?: (state: TState) => Selected,
  isEqual?: (a: Selected, b: Selected) => boolean,
): Selected
```

With no selector, behavior is unchanged (identity selector + `Object.is` → re-render on every change). With a selector, the component re-renders only when the selected slice changes by `isEqual` (default `Object.is`).

Backed by `useSyncExternalStoreWithSelector` from `use-sync-external-store/shim/with-selector` — the same primitive react-redux's `useSelector` uses internally.

Internal hooks updated to subscribe narrowly:

- `useAsyncOperations` → selector returns `state[_async]`
- `useAsyncOperation(opId)` → selector returns `state[_async][opId]`
- `useStateMachine(name)` → selector returns `state[name]`; validator methods read full state on-demand via `store.getState()`

## Rationale

- **`useSyncExternalStoreWithSelector` is the canonical primitive.** react-redux uses it. Zustand's `useStore(selector)` is built on equivalent machinery. Adopting it puts our subscription performance on the same footing as the rest of the ecosystem.
- **`Object.is` default matches the most common case.** Direct path reads (`s => s.user.name`) return primitives that compare correctly. Derived objects (filtered arrays, computed records) need `shallowEqual` or a memoized selector — opt-in cost, no default-trap surprise. (`shallowEqual` is exported from `@input-actions/core` as of 2026-11-29.)
- **Adapter abstraction unchanged.** The `Store<T>` interface still exposes `getState/dispatch/subscribe`. Selector logic lives in the hook layer; adapters don't need to know.
- **No breaking change to existing call sites.** `useStore<typeof store>()` still works — the no-selector path uses an identity selector with `Object.is`, producing exactly today's re-render-on-any-change behavior.
- **Internal hooks become first-class beneficiaries.** They're the most common subscribers and the ones most likely to be coupled to unrelated state changes. Each narrows naturally to its slice, with one test pinning the contract per hook.
- **Validator methods on `useStateMachine` read full state at call time.** Invariants may reference any part of state, but they only run when the consumer calls `canTransitionTo` or `validateTransition` — not on every store change. Subscription narrows; introspection stays correct.

## Rejected alternatives

- **Inline the shim's ~50 lines instead of taking the dep.** Less surface and one fewer install, but loses upstream fixes from the React team. The package is small (~5 KB) and ubiquitous in the React state ecosystem; adopting it is the lower-maintenance choice.
- **Shallow-equal default.** Pays cost in the 80% case (primitive reads) for a 20% benefit (derived objects). Users wanting it pass it explicitly.
- **Auto-memoize selectors.** Too much magic. Selectors should be cheap; if they aren't, the developer chooses a pattern (reselect, precomputed atom in state, etc.).
- **Hook into native adapter subscriptions** (Redux's `useSelector`, Zustand's selector hook, Jotai's atoms). Tightly couples application code to a specific adapter, breaking pillar 2 (store-agnostic). The uniform `useStore(selector)` path is what we already wanted.
- **Path-based hook `useStorePath(['user', 'name'])`.** A special case of a selector. Worth adding as a one-line ergonomic helper later, but not part of this change.

## Consequences

- New runtime dep: `use-sync-external-store@^1.6.0`. First non-peer runtime dep in `dependencies`. Adds `@types/use-sync-external-store` as a devDep.
- Three new tests in `StoreProvider.test.tsx` pin the contract: selector narrows re-renders, custom `isEqual` is respected, no-selector behavior preserved. Two more tests verify `useAsyncOperation` doesn't re-render on unrelated `_async` changes or unrelated user-state changes.
- `useStateMachine`'s validator methods now call `store.getState()` instead of capturing `state` from the render closure. Same observable behavior; subscription narrower.
- README updated to document the new `useStore` signature with selector and equality.
- Component-tree-wide re-render cascades on any dispatch are now opt-in (use `useStore()` with no selector). The default path for components that read a slice is to pass a selector.
