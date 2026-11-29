---
id: 0015
title: Shared applyAction pure reducer across adapters
status: accepted
date: 2026-05-13
supersedes: []
superseded_by: null
tags: [adapters, structure]
---

## Context

Each of the three existing adapters (Simple, Redux, Zustand) carried its own ~140-line switch statement implementing the sync action set (`action/save`, `action/merge`, `action/toggle`, `action/increment`, `action/decrement`, `action/push`, `action/remove`, `action/reset`, `action/batch`). The Zustand and Redux versions were near-copies of SimpleAdapter's logic, just wrapped in each library's respective state-update pattern.

Direct evidence the duplication drifted in practice:
- SimpleAdapter's `action/reset` was buggy (set path to `undefined` instead of restoring initial; full reset was a `console.warn` stub) — different from Redux/Zustand's working versions. Caught only when tests were added ([0011](0011-logger-gating-in-executeActions.md) era).
- Adding a fourth adapter (Jotai, see [0016](0016-jotai-adapter.md)) would have meant a fourth copy of the same switch — and the cycle continuing for any new action type added later.

## Decision

Extract the sync action set into a single pure function in `src/store/applyAction.ts`:

```ts
function applyAction<TState>(
  state: TState,
  action: Action,
  initialState: TState,
): TState
```

Each adapter's `dispatch` becomes a thin wrapper: filter out async/machine actions (handled upstream), call `applyAction` to compute next state, commit via the adapter's native mechanism (assigning `this.state`, returning from a slice reducer, calling `set()` on a Zustand store, writing to a Jotai atom).

## Rationale

- **Single source of truth for sync action semantics.** Bug fixes and new action types land in one file. The SimpleAdapter reset divergence becomes impossible.
- **Pure function** — no logging, no adapter-specific state. Each adapter logs at its level if needed.
- **Returns new state for change detection.** Adapters that need to compare references (Zustand's spread-strip-respread, Jotai's `set`) can use `next === current` to skip no-ops. Writes that change nothing (saving the current value, a merge whose keys already match, removing an absent item, deleting an absent key) also return `state` itself, so the adapters' skip covers them and selectors over unchanged slices don't re-render (amended 2026-11-29; see [0013](0013-selector-based-subscriptions.md)).
- **`action/batch` recurses inside `applyAction`** — folds nested actions into a single next state. Listeners fire once per top-level dispatch rather than per nested action.
- **Returns input unchanged for out-of-scope actions** (`action/event`, `action/async*`, `machine/*`, unknown types). Adapters route those upstream or ignore them.
- **Works with both immer-style and immutable adapters.** ReduxAdapter's reducer used to mutate the immer draft; it now returns a fresh value, which immer accepts. Zustand and Jotai are immutable already.

## Rejected alternatives

- **Keep three (then four) copies of the switch.** What we had. Drifts, as demonstrated. Net delete after extraction.
- **Have adapters implement a `reducer(state, action)` method themselves with a default that calls `applyAction`.** Adds a layer of dispatch for no real benefit; the existing layout is flat enough.
- **Move the entire sync-action handling into `executeActions.ts` so it never reaches adapters.** Possible but conflates the action-routing layer with the state-mutation layer. The `dispatch → adapter → state` contract is clean as-is; `applyAction` is the shared implementation each adapter calls.

## Consequences

- SimpleAdapter: 247 lines → 87 lines.
- ReduxAdapter: ~140-line switch removed; reducer is one line calling `applyAction`.
- ZustandAdapter: ~140-line switch + 30 lines of local path utilities removed; `handleZustandAction` shrinks to ~15 lines.
- JotaiAdapter ([0016](0016-jotai-adapter.md)) lands at ~140 lines instead of the ~290 it would have been if duplicating.
- `applyAction` exported from `index.ts` for users writing custom adapters.
- All 60 existing tests pass unchanged. The parametrized adapter test now exercises 4 adapters against the same contracts (5 tests × 4 adapters = 20 parity assertions).
- The verbose per-action `logger.debug` calls inside the old adapter switches were dropped. Adapters can still log at their dispatch level; the executor's logger already covers higher-level routing.
