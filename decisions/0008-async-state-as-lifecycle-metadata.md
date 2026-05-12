---
id: 0008
title: _async is lifecycle metadata, not a data cache
status: accepted
date: 2026-05-11
supersedes: []
superseded_by: null
tags: [async, design, philosophy]
---

## Context

After [0002](0002-async-lifecycle-in-store-via-shared-executor.md) moved async op state into the store at `state._async[opId]`, a cleanup question surfaced: records accumulate forever unless something removes them. This caused a stale-flash class of bug — a component mounts, reads `getData('load-user')` before its own dispatch fires, and sees the *previous* user's data. The natural first response was "add a TTL or LRU cleanup mechanism," but each option (auto-expire, max-N records, on-unmount nuke) introduces invisible state changes that contradict the library's "actions describe state changes" thesis.

The reframe that resolved it: stop treating `_async[opId]` as a data cache. Each record currently mixes two concerns — request lifecycle (`status`, `startTime`, `endTime`, `strategy`, `error`, `id`) and result payload (`data`). The lifecycle part is small, ephemeral, and bounded in scope. The data part is the developer's domain object that wants to live wherever makes sense in their app.

## Decision

`_async[opId]` is the framework's slice for **request lifecycle metadata**. Response data is the developer's responsibility to normalize into their domain shape via `successActions` (handler return) or `onSuccess` (action-level `AsyncOptions`). The cleanup question evaporates because the data that mattered isn't there — only small metadata records remain.

This framing drives one concrete API decision: `useAsyncOperation(opId)` defaults `clearOnUnmount: true`. Clearing the slot on unmount drops a small status record; the developer's normalized data is unaffected.

## Rationale

- **The status field is already an implicit FSM** (`idle → loading → success | error | cancelled`). Treating the slice as a tiny FSM record per op aligns naturally with the rest of the library.
- **Long-lived data already has a home** — `state.users[42]`, `state.cart.items`, `state.search.results`. Putting it there via `action/save` in onSuccess is one line; the developer decides the shape.
- **Cleanup mostly disappears.** Once data is normalized, `_async[opId]` records are tiny status entries. Clearing them on unmount is safe by default because no application code is reading them after that.
- **Memoization is the developer's call.** Want to skip a refetch? Read `state.users[42]` and decide whether to dispatch. Want a TTL? Stash `lastFetchedAt` in your domain shape. The library doesn't need to know.
- **`clear(opId)` and `clearAll()` ship as explicit escape hatches** for the cases that remain — logout (wipe everything), shared ops where one component shouldn't own the slot, devtools sanity.

## Rejected alternatives

- **Auto-TTL on success/error** — silent state changes after a timer fires. Contradicts the action-driven model. "Where did my data go?" becomes a debugging gotcha.
- **LRU cap on `_async`** — bounded memory, but evicts entries with no relationship to the user's intent. Wrong policy in obvious cases (long-running ops being read sparsely).
- **Default `clearOnUnmount: false`** — safer for shared ops (a header spinner + content body both watching the same op), but burdens the common case (one component, one op) with explicit cleanup boilerplate. The user explicitly preferred true given the metadata framing.
- **Drop `data` from `_async` entirely** — forces normalization. Cleanest mental model but breaks `getData(opId)` for one-shot ops that don't want to normalize. Kept `data` as a convenience read.

## Consequences

- `useAsyncOperation` and the chat-cart example both lean on this framing — handlers return `{ data, successActions: [...] }` that push into domain state.
- README's "Normalizing data" section documents both patterns and recommends `successActions` / `onSuccess` as the default for anything beyond one-shot reads.
- The "stale-flash" bug class is solved by the *developer's* state shape, not the library's. If you want freshness, use unique opIds per resource (`'load-user-42'` not `'load-user'`) or read from your normalized state instead of `getData`.
- `clear` / `clearAll` exposed but documented as "small ergonomic helpers, not the primary answer."
