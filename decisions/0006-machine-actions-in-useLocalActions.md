---
id: 0006
title: Machine actions supported in useLocalActions
status: accepted
date: 2026-05-09
supersedes: []
superseded_by: null
tags: [machines, hooks, parity]
---

## Context

Machine actions (`machine/transition`, `machine/retry`, etc.) were initially only supported globally via `StoreProvider`. `useLocalActions` accepted no `stateMachines` arg and silently dropped any `machine/*` dispatch with a "no machine context" warning. The infrastructure existed (`StateMachineValidator`, `MachineExecutionContext`, the executor's `processMachineAction`) — it just wasn't threaded into the local hook. This contradicted the library's "same actions, local or global" thesis.

## Decision

Add a third optional argument to `useLocalActions`: `stateMachines: StateMachineDefinition[] = []`. The hook builds its own memoized `fsmValidator` and `machineContext`, routes `machine/*` dispatches through `executeActions` with that context, and exposes machine introspection via a `getMachine(name)` helper on the return value.

## Rationale

- **Symmetry is the selling point.** "Lift from local to global is a one-component refactor" only holds if the API surfaces match. Machines being global-only broke that promise.
- **Local machines are useful.** Multi-step form wizards, expand/collapse with animating states, draft editors (`clean → dirty → saving → saved`) are all component-local lifecycles where a global store would be overkill.
- **Cost is small.** The hook adds three useMemo'd refs + a 5-line dispatch branch. The validator and context-recursion code is shared with the global path.
- **`getMachine` mirrors `useStateMachine`.** Same returned shape (`currentMode`, `allowedTransitions`, `canTransitionTo`, `validateTransition`). Different surface — function-on-return locally because the hook already provides everything; hook globally because composition is more natural there.

## Rejected alternatives

- **Leave local machines out** — locks `useLocalActions` out of half the library. No principled reason.
- **A separate `useLocalStateMachine` hook** — composable, but adds a hook for a feature that's better thought of as "an extra arg on the existing hook." Local is meant to be one-stop.
- **Make `getMachine` a hook for symmetry with `useStateMachine`** — local components already have everything in scope; a hook here would add a useless layer of indirection.

## Consequences

- Machine state lives at `state[machineName].mode` in both local and global cases. User initial state must include the slice (e.g., `wizard: { mode: 'step1' }`). *(Relaxed by [0025](0025-machine-timers-and-initial-mode.md): a missing mode falls back to the definition's `initialState`.)*
- `useLocalActions` cleanup now also clears delayed-transition timers (`delayedTimers` Set in a ref) alongside the async refs.
- Pinned by 4 machine tests in `useLocalActions.test.ts`: valid transition, invalid transition, `getMachine` introspection, onEnter/onExit side effects.
