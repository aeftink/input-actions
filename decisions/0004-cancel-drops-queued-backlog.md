---
id: 0004
title: Cancel strategy drops the queued backlog
status: accepted
date: 2026-05-09
supersedes: []
superseded_by: null
tags: [async, semantics]
---

## Context

Once `queue` and `cancel` were both implemented, the interaction between them needed defining. Sequence in question: a `queue`-strategy op runs and queues two more behind it, then a `cancel`-strategy op fires. Should the queue persist (and replay after the cancel-started op completes) or be discarded?

## Decision

The `cancel` strategy clears `refs.queues.get(operationId)` along with aborting the in-flight controller. Any backlog from before the cancel is gone — only the cancel-started op runs.

## Rationale

- **Intent alignment.** A user dispatching `cancel` is signalling "stop what's happening." Silently replaying a queued backlog when the new op finishes is the opposite of that intent.
- **Predictability.** Without this clear, the same `cancel` produces different downstream behavior depending on whether anything was queued — invisible state.
- **The aborted op's `finally` already skips queue drain** (guarded by `!controller.signal.aborted`). Without also clearing in the `cancel` branch, the queue would survive and drain when the *next* successful op completed — a delayed-replay surprise.

## Rejected alternatives

- **Queue survives across cancel** — surfaces the "delayed replay" surprise above. Hard to reason about, no use case in mind for it.
- **`cancel` also aborts queued entries (e.g., reject their promises)** — queued entries are pre-handler args, not in-flight requests. There's nothing to abort. Just discarding them is correct.

## Consequences

- Documented in the README's async-strategies table.
- Pinned by `useLocalActions.test.ts` → `"cancel drops the queued backlog instead of resuming it"` and the equivalent test in `StoreProvider.test.tsx`. Both fail loudly if a future refactor removes the `refs.queues.delete(operationId)` line.
