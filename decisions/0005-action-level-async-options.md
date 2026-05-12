---
id: 0005
title: Action-level AsyncOptions for onSuccess / onError
status: accepted
date: 2026-05-09
supersedes: []
superseded_by: null
tags: [async, api]
---

## Context

Pre-refactor, async handlers expressed follow-up actions by returning a shape like `{ data, successActions: [...] }` from the handler body, or throwing an error with `errorActions` attached. This couples handler implementation to the framework's action protocol: every handler that wants follow-ups has to know about the special return shape. It also makes follow-ups invisible at the call site — you have to read the handler to know what dispatches result.

## Decision

Widen slot 3 of `action/async` to accept an `AsyncOptions` object alongside the existing strategy string. `AsyncOptions = { strategy?, delay?, onSuccess?, onError? }`. Handler-returned `successActions` / `errorActions` continue to work as an escape hatch. When both are present, action-level fires first.

## Rationale

- **Call-site visibility.** Reading `dispatch(['action/async', 'save-user', 'saveUser', { strategy: 'prevent', onSuccess: [...] }, payload])` tells you everything that happens, in one tuple. No handler hop required.
- **Pure handlers.** Handlers can return plain results (`return data`) and stay testable in isolation. The framework concerns (what to dispatch on success) live where they belong — at the call site.
- **Backward compatible.** Existing handlers returning `{ data, successActions }` continue to work unchanged. The widening of slot 3 detects strategy-string vs options-object at runtime; the old tuple shape (`['action/async', id, type, 'prevent', ...args]`) still parses correctly.
- **The escape hatch is intentional.** Some handlers need to construct actions from the response payload (e.g., normalizing a fetched user into `state.users[id]` where `id` came from the response). That's hard to express at the call site without an extra dispatch, so the handler-return path stays.

## Rejected alternatives

- **Only call-site, drop handler-return** — breaking change to existing usage, and forces awkward two-dispatch patterns where the handler-return form is naturally one. Compatibility wins.
- **Only handler-return, never call-site** — current state. Couples handler shape to framework, hides follow-ups from the call site. Not adopted.
- **Separate action type for "async with options"** — e.g., `action/async-with`. Adds a third spelling of the same concept. The polymorphic slot 3 keeps the action vocabulary small.

## Consequences

- `Action` tuple union slot 3: `(AsyncConcurrencyStrategy | AsyncOptions)?`. `ActionType = Action[0]` is unaffected.
- The chat-cart example uses both patterns side-by-side to demonstrate when each fits.
- `AsyncOptions.delay` provides the debounce delay when `strategy: 'debounce'`. The positional-arg form (`['action/async-debounce', id, type, 300, ...args]`) still works.
