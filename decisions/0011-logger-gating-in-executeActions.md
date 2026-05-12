---
id: 0011
title: Logger gating in executeActions with explicit level mapping
status: accepted
date: 2026-05-12
supersedes: []
superseded_by: null
tags: [observability, logging]
---

## Context

`src/core/executeActions.ts` had 20 raw `console.log` / `console.warn` / `console.error` calls scattered through the machine action handlers. A UI driving transitions on user input could easily produce 100+ log lines per minute in production. The rest of the codebase uses `createStoreLogger`/`createComponentLogger` from `src/utils/logger.ts` (level-gated, default `WARN`); `executeActions.ts` was the holdout.

## Decision

Replace the 20 `console.*` calls with a module-scope logger (`const log = createComponentLogger('executeActions')`). Map each call site to an explicit level. Strip emoji prefixes — the logger adds severity markers (`[DEBUG]` / `[WARN]` / `[ERROR]`) which now do that job.

## Rationale

- **Default-quiet in production.** Logger default level is `WARN`. Mapping success-path messages to `debug` silences them unless an operator opts in via `Logger.setGlobalConfig({ level: LogLevel.DEBUG })`.
- **Explicit level for each call site** removes ambiguity. The mapping in the table below is the contract.
- **Consistency with the rest of the codebase.** Adapters and the rest of the lib already use the logger. This file was the outlier.
- **Emoji removal.** ✅ ❌ 🔄 ⏰ ⚠️ were doing severity signaling — redundant with the logger's level prefix. Removing them makes log output uniform and slightly easier to grep.

### Level mapping

| Call site | Level | Why |
|---|---|---|
| "No machine context provided" | warn | Developer misuse — actionable. |
| "Machine X not found in state" (×2) | warn | Misuse. |
| "Unknown machine action type" | warn | Typo or misuse. |
| Valid transition | debug | Normal flow. |
| Invalid transition | warn | Validator caught a real problem. Recoverable but worth surfacing. |
| Conditional transition success/fail | debug | Normal flow. |
| Sequence start / step / completed | debug | Normal flow. |
| Sequence failed at step N | error | Hard fail. |
| Retry success / failure (per attempt) | debug | Expected — retry is the recovery mechanism. |
| Retry limit exceeded | error | Hard fail. |
| Scheduling/executing delayed transition | debug | Normal flow. |
| Forced transition | warn | Validation bypassed — worth flagging. |

## Rejected alternatives

- **Leave as `console.*`** — what we had. Production noise plus inconsistency with the rest of the codebase. No principled reason to keep.
- **Default level `INFO`** — would surface "retry attempt failed" at runtime. Argument for: ops people might want to spot flaky machines. Argument against (which won): the *real* signal is "retry limit exceeded," and that stays `error`. Per-attempt retry failures are too chatty for default output.
- **Keep emoji prefixes** — cosmetic; doesn't change behavior. Stripping them is purely consistency.
- **Sweep adapter init-path `console.log`s in the same pass** — there are a handful in `loadZustand` and Redux init. One-time-per-app cost, low impact. Out of scope for this decision; defer to a separate sweep.

## Consequences

- Production log volume from `executeActions.ts` drops to "misuse warnings + hard failures + forced-transition warnings."
- Devs investigating machine behavior bump the global level to `DEBUG`.
- Tests untouched; logger behavior is orthogonal to action correctness.
- Sets the precedent that any future code path under `core/` should use the component logger from day one.
