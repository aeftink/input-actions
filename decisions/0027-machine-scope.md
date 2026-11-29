---
id: 0027
title: Machines are flat, target-named and store-backed; statecharts are out of scope
status: accepted
date: 2026-11-29
supersedes: []
superseded_by: null
tags: [machines, scope, philosophy]
---

## Context

The November 2026 audit listed features a statechart library would have and ours doesn't: per-edge transition guards, event-named transitions (`send('SUBMIT')`), nested and parallel states, and final states. None of these is a bug. But nothing written down said they were left out on purpose. That makes each one look like a gap waiting to be filled, and makes it hard to say no to a request for one.

## Decision

A machine here is a **flat set of named modes over the app's store**. It has these parts, and no others:

- **Modes and allowed edges.** `states[mode].allowedTransitions` lists the modes it may move to. Transitions name their **target** (`['machine/transition', 'checkout', 'payment']`), not an event.
- **Entry guards.** `invariants(state)` guards entry into a mode, checked against the state as it would be after the move. `machine/transition-if` branches on the result.
- **Lifecycle hooks.** `onEnter` and `onExit` are action lists, the same data as any other dispatch.
- **Store-backed data.** A machine's only data of its own is `state[name].mode` (and `.error`). Everything else lives in the developer's store and is read by invariants and written by hooks.
- **Composition primitives.** `machine/sequence`, `retry`, `delay` and `force` (ADR 0012, ADR 0025), plus machine-rooted bindings for "which events exist in this mode" (ADR 0022).

These are **out of scope**. Each has the existing way to express it:

| Statechart feature | Here |
|---|---|
| Event-named transitions | Machine-rooted bindings map a UI event to a transition per mode (ADR 0022). The event name lives in the binding, the target in the action. |
| Per-edge guards | `invariants` on the target mode, or `machine/transition-if` at the call site. |
| Nested (hierarchical) states | Split into two machines, or flatten (`editing.dirty` becomes `editingDirty`). |
| Parallel (orthogonal) states | One machine per region. They share the store, and `onEnter` can transition another machine. |
| Final states and done events | A mode with `allowedTransitions: []` is terminal. Its `onEnter` is where the "done" reaction goes. |
| `after` (delayed) transitions | `machine/delay` in `onEnter`, scoped to the visit (ADR 0025). |
| History states, actors, spawning | Not provided. |

## Rationale

- **The machine is a guard rail around the store, not a second store.** The library's premise is that state lives in one place and changes are data (ADR 0020). Statechart context, actors and history would each add machine-owned state beside the store. It would need its own reads, its own serialization and its own devtools story.
- **Target-named transitions keep actions readable as data.** `['machine/transition', 'checkout', 'payment']` says where it goes. With event names, finding out what a tuple does would mean cross-referencing the machine definition. That's the indirection the tuple format exists to avoid.
- **Each excluded feature has a cheap equivalent above.** Hierarchical and parallel states are the only ones without a one-line answer, and splitting into multiple machines covers the cases the examples and the RWA have needed.
- **Apps that need full statecharts have XState.** Competing with it would mean rebuilding most of it. That's the wrong trade for a library whose machines are a convenience layer over its store.

## Rejected alternatives

- **Add features as requested.** Each one alone looks small. Together they turn the validator into a statechart interpreter, with semantics (event bubbling, parallel entry order) that the dispatch model doesn't have.
- **An XState adapter.** That's possible later as a separate package that reads XState's state into the store. It doesn't need anything in core, so it isn't a reason to grow the built-in machines.

## Consequences

- Feature requests for the items in the table get pointed here. A request backed by a use case the table can't express is a reason to revisit this ADR.
- The docs' machine page states the scope and links here.
