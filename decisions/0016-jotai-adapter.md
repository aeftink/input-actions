---
id: 0016
title: Jotai adapter wraps state in a single root atom
status: accepted
date: 2026-05-13
supersedes: []
superseded_by: null
tags: [adapters, jotai]
---

## Context

Jotai is a state-management library with an atomic model: each `atom(value)` is its own piece of state, subscriptions are per-atom. The other three adapters (Simple, Redux, Zustand) use a different model: one top-level state object accessed via `Store<TState>`'s `{ getState, dispatch, subscribe }`. The library's action protocol is **path-based** (`['action/save', ['user', 'name'], value]`) — a path can target any depth in a single nested state shape.

Two ways to integrate Jotai presented themselves:

A. **Single-atom wrapper.** Hold the entire app state inside one Jotai atom in a dedicated Jotai store. The action vocabulary mutates that single atom.
B. **Path-to-atom mapping.** Map each path to its own atom via `atomFamily`. True atomic granularity.

## Decision

Adopt (A). The Jotai adapter creates one root atom holding the full state and a dedicated Jotai store. `getState`/`dispatch`/`subscribe` interact with that root atom via `store.get`, `store.set`, `store.sub`. Sync action handling delegates to the shared `applyAction` ([0015](0015-shared-applyAction-pure-reducer.md)).

```ts
this.rootAtom = atom(initialState);
this.jotaiStore = createStore();
this.jotaiStore.set(this.rootAtom, initialState);
// ...
dispatch(action) {
  const next = applyAction(this.getState(), action, this.initialState);
  this.jotaiStore.set(this.rootAtom, next);
}
```

## Rationale

- **Matches the library's `Store<TState>` interface.** Same three methods, same semantics. No adapter-specific contract change.
- **Path-based actions don't map cleanly to atoms.** `['action/save', ['user', 'preferences', 'theme'], value]` targets a deeply nested field. To do this atomically we'd need stable keys per path, an atomFamily per type, plus a redesign of action shapes. Out of scope for "adapter."
- **The value of Jotai integration is interop, not granularity.** Users who already use Jotai get to share their store, plug in Jotai's persistence / devtools / suspense add-ons, and use our action vocabulary against the same store. That works with a single root atom.
- **No new code paths.** The adapter is ~140 lines, almost all of which are loading/scaffolding identical to Redux/Zustand. The sync action logic comes for free from `applyAction`.
- **Parametrized test coverage.** `adapters.test.tsx` already runs the same five `useStore` contracts against every adapter. Adding Jotai means adding one entry and getting 5 new test assertions for free — total goes from 60 → 65.

## Rejected alternatives

- **Path-to-atom mapping (Option B above).** Would unlock per-field subscription granularity natively via Jotai — but at the cost of redesigning the action model and breaking parity with the other adapters. The library's selector-based subscription ([0013](0013-selector-based-subscriptions.md)) already gives consumers narrow re-renders without atom decomposition.
- **Skip the adapter entirely; tell Jotai users to write their own.** Fair, but the cost of adding one is small once `applyAction` exists, and "we support Jotai" is a meaningful adoption signal.
- **Don't add `jotai` to peerDependencies; rely on devDep + dynamic import only.** The other optional adapters (`@reduxjs/toolkit`, `zustand`) are documented as optional peers. Consistent treatment for Jotai keeps the expectations uniform.

## Consequences

- New file: `src/store/adapters/JotaiAdapter.ts` (~140 lines). New exports from `index.ts`: `JotaiAdapter`, `createJotaiStore`, `createJotaiStoreSync`, `ensureJotaiLoaded`, `isJotaiAvailable`.
- `jotai@^2.0.0` added to optional peerDependencies + peerDependenciesMeta. `jotai@^2.20.0` is the resolved devDep.
- Same lifecycle as the other dynamic-import adapters: `loadJotai` runs eagerly on module import; `createJotaiStore` (async) waits for it. The sync variant throws if Jotai isn't loaded yet.
- The Jotai adapter intentionally does NOT decompose state into per-field atoms. Path-based actions would not map naturally; the selector hook (`useStore(s => ...)`) provides the per-component narrowing instead.
- Adapter table in README expanded; "Use Jotai when sharing a store with other Jotai code in the app" is the recommendation.
