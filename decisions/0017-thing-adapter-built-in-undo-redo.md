---
id: 0017
title: thi.ng/atom adapter with built-in undo/redo via History
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [adapters, thi.ng, undo-redo]
---

## Context

After adding the Jotai adapter ([0016](0016-jotai-adapter.md)) the obvious next question was whether more adapters were worth adding. Each one needs a distinguishing reason to exist beyond "another backing store." The thi.ng umbrella's `@thi.ng/atom` package brings something the other four adapters don't natively support: **undo / redo as a first-class capability**, via its bundled `History` class.

Quick survey of related thi.ng packages:

| Package | What it brings | Fit |
|---|---|---|
| `@thi.ng/atom` | `Atom<T>` (atomic state with watches), plus `Cursor`, `View`, `History` | Strong — direct mapping to `Store<T>` + unique history feature |
| `@thi.ng/paths` | Path-based getters/setters | Redundant with our existing `path.utils` |
| `@thi.ng/rstream` | Reactive streams | Different mental model; overkill |

## Decision

Add `ThingAdapter` backed by `@thi.ng/atom`'s `Atom<T>`. Adopt `@thi.ng/atom` as an optional peerDep + devDep, dynamically imported like the other optional adapters. The adapter accepts an `{ history: true | { maxLen } }` option that wraps the atom in `History`, exposing `undo` / `redo` / `canUndo` / `canRedo` / `clearHistory` as extension methods on the concrete `ThingAdapter<T>` class.

Sync action handling delegates to the shared `applyAction` ([0015](0015-shared-applyAction-pure-reducer.md)).

## Rationale

- **Built-in undo/redo is the distinguishing capability.** Every other adapter requires roll-your-own history (Redux: middleware; Zustand: plugin; Jotai: separate state; Simple: manual stack). `@thi.ng/atom`'s `History` is one constructor call and intercepts every swap/reset on the wrapped atom.
- **`History` implements `IAtom<T>`.** That means routing dispatch through the history wrapper transparently records each action. The adapter's `target` getter resolves to `history ?? atom`; getState/dispatch/subscribe all use it.
- **Watches fire on undo.** `History.undo()` calls `state.reset(previousValue)` on the wrapped atom; reset notifies watchers. So `useStore` re-renders correctly on undo without any extra wiring — the same subscription path serves dispatched actions and history navigation alike.
- **Optional via constructor option.** Without `{ history: true }`, the adapter is a thin wrapper over `Atom<T>` — no overhead. The `undo` / `redo` methods become no-ops returning `undefined` / `false`.
- **Factory returns the concrete type.** `createThingStore` returns `Promise<ThingAdapter<T>>` rather than `Promise<Store<T>>` — consumers retain access to history methods without casting. `StoreProvider` still accepts the result since `ThingAdapter` implements `Store<T>`.
- **External atom support, like Jotai's adapter ([0016](0016-jotai-adapter.md)).** Pass `{ atom: existingAtom }` to share with vanilla thi.ng code (cursors, views, custom watches).

## Rejected alternatives

- **Skip the adapter.** Five adapters might be enough. But the differentiator is real — built-in undo/redo isn't free elsewhere in the lineup. And the implementation is small once `applyAction` exists.
- **Always wrap in History.** Forces undo/redo overhead on every consumer. Many apps don't want it; the option to enable it keeps the default path lean.
- **Expose `undo`/`redo` on the abstract `Store<T>` interface.** Would force every adapter to implement them — Simple, Redux, Zustand, Jotai would all return no-ops. Better to keep `Store<T>` minimal and put adapter-specific capabilities on the concrete class.
- **Use thi.ng's `@thi.ng/paths` to replace our `path.utils`.** The two address similar problems but the swap touches every adapter and `applyAction`. Out of scope; the existing utils are fine.

## Consequences

- New file: `src/store/adapters/ThingAdapter.ts` (~170 lines including JSDoc).
- New exports from `index.ts`: `ThingAdapter`, `createThingStore`, `createThingStoreSync`, `ensureThingAtomLoaded`, `isThingAtomAvailable`.
- New optional peerDep: `@thi.ng/atom@^5.0.0`. Resolved devDep: `@thi.ng/atom@^5.3.63`.
- Parametrized adapter test gains a `ThingAdapter` row (+5 contract assertions).
- Four new adapter-specific tests for the history extension: undo/redo walk, subscriber notification on undo, no-op without history, `clearHistory`.
- New example: `examples/thing/` — todo list with undo/redo. Demonstrates `action/batch` as an atomic undo step.
- Test count: 70 → 74. `pnpm turbo run build` covers 6 examples + lib + docs stub.
- The "subscribe to all changes" pattern in `HistoryBar.tsx` (just calling `useStore()` with no selector to trigger re-renders) is documented as the intended way to keep adapter-specific UI in sync with state transitions.
