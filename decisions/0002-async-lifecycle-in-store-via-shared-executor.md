---
id: 0002
title: Async lifecycle in store via shared executor
status: accepted
date: 2026-05-08
supersedes: []
superseded_by: null
tags: [async, architecture, store]
---

## Context

Pre-refactor, `useLocalActions` and `StoreProvider` each had near-identical async code (concurrency strategies, AbortController tracking, success/error handling). The provider tracked async-op state in a separate `useState<asyncOps>`, parallel to the store — contradicting the library's "actions describe state changes" thesis. Two near-copies of subtle logic were a maintenance hazard and the global version was only ~50% implemented (`queue` and `debounce` strategies fell through silently).

## Decision

Extract `src/core/asyncExecutor.ts` as the single executor for async actions. Both `useLocalActions` and `StoreProvider` instantiate it. Async operation state lives in the store at the reserved `_async` key, written via the same `action/save` and `action/merge` dispatches as user state.

## Rationale

- **Single source of truth for async logic.** The 5 strategies, AbortController plumbing, and follow-up dispatch chain exist in exactly one place. Both call sites pass `{ dispatch, getState, asyncHandlers }` and a refs bag.
- **Async state IS state.** Treating `_async` as a normal store slice unlocks Redux DevTools, `useStore` subscription, and the same selectors users already write. The old `useState<asyncOps>` was an escape hatch from the model.
- **`action/merge` for patches gets latest-state semantics for free** in both call sites — local hook via `setState(prev => ...)`, global store via live `getState()`. No closure-staleness across awaits.
- **Cleanup is automatic.** The executor's `disposeAsyncExecutorRefs(refs)` aborts in-flight controllers and clears timers on unmount; both surfaces wire it via `useEffect`.

## Rejected alternatives

- **Keep two implementations in sync manually** — what was happening before. They drifted. The global version was missing strategies and had `@ts-expect-error` annotations papering over type mismatches.
- **Per-op state in custom refs instead of the store** — keeps async state out of `useStore`'s subscription path (a perf win), but loses devtools observability and forces a separate read API. Not worth the trade.

## Consequences

- The unified `dispatch` returned from `useDispatch` routes sync/async/machine actions transparently — consumers don't case-switch on action type.
- `_async: {}` in initial state becomes documented practice for Redux/Zustand stores (they require the slice to be pre-allocated). SimpleStore creates it lazily.
- The `useGlobalState` hook (which returned a thunk factory tied to the old executor) was removed; its API surface is now covered by `useStore` + `useDispatch` + `useExecuteActions`.
- Forced [0003](0003-refs-based-in-flight-tracking.md) — the synchronous-concurrency-check decision, surfaced during the test pass for this work.
