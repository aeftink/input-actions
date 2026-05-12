---
id: 0003
title: Refs-based in-flight tracking for async concurrency
status: accepted
date: 2026-05-09
supersedes: []
superseded_by: null
tags: [async, concurrency, react]
---

## Context

The async executor's concurrency strategies (`prevent`, `queue`, `cancel`) need to ask "is an operation with this id currently in flight?" before deciding what to do. The first cut of [0002](0002-async-lifecycle-in-store-via-shared-executor.md) checked `getAsyncOpFromState(getState(), opId)?.status === 'loading'`. Tests revealed this broke under same-tick rapid dispatches: three `action/async-queue` calls inside one `act()` block all ran in parallel because React batched the `setState` and every dispatch read stale `undefined`.

## Decision

Use `refs.controllers.has(operationId)` as the in-flight check inside the executor's strategy switch. Store state remains the home for UI-facing status (`isLoading`, `hasError`, etc.) but synchronous concurrency decisions read from the mutable ref bag, which is updated synchronously inside `runOperation`.

## Rationale

- **React batching is fundamental, not a bug we can work around with state shape.** Multiple dispatches inside a single act/tick all see the pre-tick state; the executor needs to see the post-first-dispatch reality, which only mutable refs can express.
- **Refs as the source of truth for "in-flight"** are already in the design — `refs.controllers` holds the AbortControllers. Reading from the same source we write to is the natural alignment.
- **Store state stays the source of truth for status reporting.** `useAsyncOperations` and `useAsyncOperation` still read from `state._async[opId]` — what they see is what's been committed, which is the right semantic for UI.
- **The two readers don't need to agree at every microsecond.** During the gap between "dispatch fires → state replaced with loading" and the next React commit, refs say "in flight," state still says "undefined." That's fine — only the executor reads refs.

## Rejected alternatives

- **Force a synchronous state read** (e.g., `setState`'s functional updater chain) — possible but requires inlining state reads inside dispatch, which complicates the executor's dependency on the store interface. The refs approach has zero infrastructure cost.
- **Re-check state inside a microtask** — adds a `Promise.resolve()` per dispatch. Subtle, fragile, hard to reason about. Refs win on simplicity.

## Consequences

- The `prevent` strategy also had this bug (same-tick dispatches both running). Test for `prevent` didn't catch it because the test put dispatches in separate `act()` blocks, giving React a chance to flush between them. The fix repaired both.
- Adapter implementations don't need to expose synchronous state — the executor doesn't read from them for concurrency decisions.
- Surfaces a tension: if external code wanted to ask "is this opId loading?" synchronously, it'd have to use the same refs. Currently the read API (`isLoading`) reads from state, which is correct for UI but lags by one tick. So far this has not caused issues; flagging as a known edge.
