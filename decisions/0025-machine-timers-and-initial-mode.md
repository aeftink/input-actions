---
id: 0025
title: Machine timers are scoped to the state visit; initialState is the fallback mode
status: accepted
date: 2026-11-29
supersedes: []
superseded_by: null
tags: [machines, async, timers, ssr]
---

## Context

Two machine actions schedule work for later: `machine/delay` (transition after N ms) and `machine/retry` (re-attempt with backoff). Both had gaps:

- `machine/retry` backoff used a raw `setTimeout`. It wasn't tracked by the provider, so it survived unmount and could dispatch into a dead store.
- Neither timer checked what had happened in the meantime. A typical `onEnter: [['machine/delay', 'toast', 'hidden', 3000, []]]` that the user dismisses after 1s still fired at 3s. It tried `hidden -> hidden`, failed validation and wrote a spurious `Invalid transition` error. Worse, if the machine had left and come back to the same state, the old timer cut the new visit short.

Separately, `StateMachineDefinition.initialState` was required but never read. A store without the `state[name]` slice made every transition log "not found" and do nothing, and `useStateMachine` reported `currentMode: undefined`.

## Decision

**Machine timers belong to the state visit that scheduled them.** Every committed mode change (`commitMode`: transition, transition-if, force, sequence step, retry success) bumps a per-machine epoch counter held by the provider (`MachineExecutionContext.modeEpochs`). `scheduleInVisit` records the epoch and the mode when scheduling. When the timer fires, it runs only if both are unchanged. Otherwise it's dropped with a debug log. A dropped retry also resets its attempt count. The mode comparison catches modes written directly with `action/save`, which don't go through `commitMode`.

Both timers run on `MachineExecutionContext.scheduleCallback`, which uses the provider's tracked timer set. `StoreProvider` and `useLocalActions` both implement it, and it is cleared on unmount. If a custom context omits it, `setTimeout` is the fallback.

**`initialState` is the mode when state has none.** `StateMachineValidator.getMode(name, state)` returns `state[name].mode ?? definition.initialState`. Every executor path and every reader (`useStateMachine`, `getMachine`, machine-rooted bindings) goes through it. The first transition writes the slice. A mode present in state always wins, so seeded or hydrated stores behave as before. The validator warns at construction if `initialState` isn't a declared state.

## Rationale

- **Drop at fire time, not cancel on exit.** Cancelling on exit would need a timer registry per machine, plus a cancel handle threaded through `scheduleDelayedAction` (a public context field returning `void`). The epoch check is a few lines and needs no new public contract. It's also robust to mode changes that bypass `commitMode`. The cost is a no-op callback firing later, and it's cleared on unmount anyway.
- **Epoch, not just mode.** Comparing only the mode would let a timer from a previous visit fire in a later visit of the same state (`green -> off -> green`). Each visit should get its own timer, which matches how `onEnter` re-arms on every entry.
- **Fallback read, not seeding.** Seeding a global store would mean a dispatch on mount: an extra commit, and a first render that differs between server and client. Seeding only the local hook would make local and global disagree. A read-side fallback costs nothing, is identical in both, and makes the required `initialState` field mean something.

## Rejected alternatives

- **Keep firing and let validation reject it.** That's what happened before. It writes misleading errors and can't tell a stale visit from a live one.
- **Warn when the slice is missing instead of falling back.** It flags the problem but keeps the field meaningless, and every consumer still has to seed a value the definition already declares.
- **Store the epoch in state.** It would leak bookkeeping into user state and serialized snapshots. Like the retry tracker, it's provider-side runtime data.

## Consequences

- A delayed transition that used to "win" after the machine had moved on now silently doesn't fire. Code that relied on that should use `machine/force` or schedule outside the machine.
- `useStore(s => s.m.mode)` still reads `undefined` until the first transition if the slice isn't seeded. `useStateMachine` is the reader that knows about the fallback.
- Validator methods accept `fromMode: string | undefined` (they always handled it at runtime).
- `currentMode` from `useStateMachine` / `getMachine` is typed `string` (it was `any`). With the fallback, every registered machine has a mode. Typing it `string | undefined` would have broken consumers that index by it (the chat example did) to cover only an unregistered machine name, which already warns.
