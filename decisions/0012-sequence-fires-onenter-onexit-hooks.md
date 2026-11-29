---
id: 0012
title: machine/sequence fires onEnter and onExit hooks per step
status: accepted
date: 2026-05-13
supersedes: []
superseded_by: null
tags: [machines, semantics]
---

## Context

`machine/sequence` pre-validates a multi-step transition path, then applies the mode changes in order. The original implementation called `dispatch(['action/save', [machineName, 'mode'], step.mode])` for each step but did not fire the `onEnter` / `onExit` hooks attached to those states. Regular `machine/transition` does fire them (via `validateTransition`'s collected `result.sideEffects`). Entering a state via sequence therefore behaved differently from entering it via transition — surprising and inconsistent.

A Layer B composition test surfaced this when a sequence's final step landed in a state whose `onEnter` cleared a cart and dispatched a nested transition on a second machine. Neither side effect ran.

## Decision

`machine/sequence` now fires each step's `onEnter` / `onExit` hooks in the same order regular transitions do: mode change, FSM side effects (onExit prev + onEnter target), then user-provided `step.actions`. The pre-validation loop already calls `validateTransition` which collects sideEffects; we now retain them in a per-step array (`stepSideEffects`) and replay them during the execution phase.

## Rationale

- **Consistency.** Reaching a state via sequence should be indistinguishable from reaching it via transition. If a state has `onEnter: [['machine/transition', 'notification', 'success']]`, the notification machine should advance regardless of which path got us into the state.
- **No new validation cost.** The pre-validation loop already builds the `TransitionResult` for each step. Keeping the `sideEffects` field is free; computing them again at execution time would double the work.
- **Composability.** Nested machine actions inside `onEnter` already work correctly thanks to [0010](0010-state-machine-validator-in-core-fsm.md)'s recursion-context fix. The sequence path just wasn't routing through it.

## Rejected alternatives

- **Keep the old behavior (skip hooks)** — would require documenting a non-obvious carve-out: "sequence is just a multi-step `action/save` to mode; if you want hooks, use individual transitions." No real use case for this; pure footgun.
- **Re-validate inside the execution loop** — would let `step.actions` from earlier steps influence sideEffects of later steps (e.g., if an earlier step's action satisfies a later step's target-state invariant). Currently impossible because pre-validation collects against a single starting state snapshot. Defer until a concrete need; pre-validation semantics already exclude this case.

## Amendment (2026-11-29): pre-validation projects earlier steps' writes

Validating every step against the starting state rejected sequences whose later invariant depended on an earlier step's write (`payment`'s `onEnter` records the method that `confirmed` requires). Pre-validation now runs against a **projected** state. After each step passes, its mode and its sync writes (`onExit`/`onEnter` and `step.actions`, including inside batches) are applied with the shared reducer (ADR 0015). The next step is validated against that result. Nothing commits until every step passes, so the sequence stays atomic, and the execution loop is unchanged.

The provider supplies the reducer as `MachineExecutionContext.projectAction`, so `core/` doesn't import `store/`.

What isn't projected:
- **Async, event and machine side effects.** They have no synchronous result.
- **`action/reset` in a global store.** The store doesn't expose its initial state, so a projected reset leaves the value as it is. The local hook projects it to its `initialState`.

A step's own `actions` run after its invariant is checked, the same as with `machine/transition`. Only *earlier* steps' writes are visible.

Pinned by `packages/integration-tests/src/sequence.test.tsx` (every adapter plus the local hook) and the reset cases in `packages/core/src/inlineProps.test.tsx`.

## Consequences

- Behavior change for any consumer who was relying on the silent-hook-skip. None known in this repo or the four examples.
- Pinned by the Layer B composition test in `src/core/fsm.test.ts` — entering `confirmed` via a sequence triggers both `onEnter` actions (clear cart, transition notification machine).
- The pre-existing Layer A test `"all valid: applies each step in order, runs step actions"` still passes because its machine has no onEnter/onExit defined.
