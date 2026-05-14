---
id: 0019
title: MobX adapter — observable.box with getBox() escape hatch
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [adapters, mobx]
---

## Context

After scoping ([0018](0018-scoped-packages.md)), adding a new adapter is mechanically simple — a new package under `@input-actions/` that delegates to the shared `applyAction`. The question is "what library justifies the surface." The five existing adapters cover: zero-deps (Simple), Redux ecosystem (Redux), lightweight modern (Zustand), atom-based + persistence (Jotai), built-in undo/redo (thi.ng).

MobX brings something none of those have: **reactive primitives (`autorun`, `reaction`, `computed`) that track reads outside React's lifecycle**. The other adapters all require explicit `subscribe(listener)` plumbing for any non-React consumer of state. MobX does it declaratively.

## Decision

Add `@input-actions/mobx` adapter backed by `observable.box`. State is held in a single MobX box (deep observation disabled — applyAction produces fresh immutable references on every dispatch, so deep tracking would fight the immutable model). Mutations route through `runInAction` so MobX strict mode (`enforceActions: 'always'`) is respected by default.

The adapter exposes `getBox()` as an extension method on the concrete `MobxAdapter<TState>` class — adapter-specific surface, not part of the abstract `Store<T>`. Consumers who want MobX-native reactivity (`autorun`, `reaction`, `computed`, mobx-react `observer`) reach for it directly.

## Rationale

- **`observable.box({ deep: false })` is the correct fit.** Our state model is immutable — every dispatch replaces the entire state reference. Deep observation would re-observe sub-properties on every replacement, generating spurious change notifications and fighting MobX's structural tracking. `deep: false` makes the box a single observable cell holding an immutable value; reactions fire exactly once per state change.
- **`runInAction` wraps every set.** MobX's strict mode requires mutations inside actions. Wrapping defensively keeps the adapter compatible regardless of the consumer's `configure({ enforceActions })` setting.
- **`reaction(() => box.get(), fn, { fireImmediately: false })` for `subscribe`.** Returns a disposer (used as the unsubscribe). Matches our `Store<T>` subscription contract — fires on change, not on setup.
- **`getBox()` is the bridge to MobX's value proposition.** Without it, MobX-backed state is no different from any other adapter's state. With it, consumers can `autorun(() => log(box.get()))` once and forget — MobX tracks the read, re-runs the autorun on every change, disposes when its containing scope cleans up. This is the differentiator vs. the other adapters.
- **Concrete `MobxAdapter<TState>` returned from factories** so `getBox()` is reachable without casting, mirroring [thi.ng's pattern](0017-thing-adapter-built-in-undo-redo.md) of exposing adapter-specific extensions on the concrete class.

## Rejected alternatives

- **Use `observable(stateObject)` instead of a box.** Tempting because it gives per-property reactivity for free, but our applyAction returns a brand-new state object every dispatch. Replacing the observable's contents reference-by-reference would either break MobX's tracking (new object every time) or require deep merging (incompatible with applyAction's immutable contract). The box is the clean alignment.
- **Use mobx's `makeAutoObservable` on the wrapped state.** Same problem — assumes the state stays the same object identity and properties mutate on it. We mutate by reference replacement, not by property assignment.
- **Skip `runInAction` and require users to set `enforceActions: 'never'`.** Cleaner-looking code, but pollutes the consumer's MobX configuration in a way they didn't ask for. The runInAction wrap is a five-character cost per dispatch — trivial.
- **Hide `getBox()` and expose `subscribe` only.** Loses the MobX-specific value proposition. The whole reason to use this adapter over the others is access to MobX primitives — making them opt-out instead of opt-in would defeat the purpose.

## Consequences

- New package: `@input-actions/mobx` (~130 lines including JSDoc). Peer deps: `@input-actions/core` and `mobx`. Dev resolves both via workspace; published packages declare them as non-optional peers.
- Integration test count: 29 → 34 (the parametrized adapter row adds 5 contract assertions for MobX).
- New example at `examples/mobx/` — a todo list. `TodoComposer` and `TodoList` use only the standard `useStore` / `useDispatch` hooks. `DebugLog` uses a vanilla MobX `reaction` (no React subscription) to feed an in-app log. `store.ts` declares an `autorun` that updates `document.title` reactively. Demonstrates the "reactive reads outside React" capability cleanly.
- Adapter comparison table in the core README gains a MobX row. Per-package CLAUDE.md and root README updated.
- Test count across the workspace: 79 (45 in core, 34 in integration-tests). All adapters still pass the same five `useStore` contract assertions.
- Turbo task count: 16 (was 14 — `@input-actions/mobx#build` and `input-actions-mobx-example#build`).
