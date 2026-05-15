---
id: 0023
title: useActions — canonical dispatch API for event handlers
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [api, ergonomics, dispatch]
---

## Context

By the time bindings landed (ADRs [0021](0021-action-bindings.md), [0022](0022-machine-rooted-bindings.md)), the library had three viable ways to dispatch from JSX:

```tsx
// (a) inline closure with useDispatch
const dispatch = useDispatch();
<input onChange={(e) => dispatch(['action/save', path, e.target.value])} />

// (b) useExecuteActions + array wrapper
const execute = useExecuteActions();
<input onChange={(e) => execute([['action/save', path, 'event/target.value']], e)} />

// (c) bindings registry
const handlers = useBoundActions('profile.name');
<input {...handlers} />
```

All three work; none feels like a default. (a) leaks event handling into a closure; (b) is more verbose than (a); (c) is great when behaviour is shared or state-chart-shaped but overkill for one-off inputs. New users hit decision fatigue immediately.

The examples in the repo had drifted between (a), (b), and a mix of bindings inside the chat example.

## Decision

Add `useActions()` (global) and `actions` (returned from `useLocalActions`) as the **canonical** dispatch shorthand:

```tsx
const actions = useActions();

// Single action — argument is the tuple itself.
<input
  onChange={actions(['action/save', ['name'], 'event/target.value'])}
/>

// Multiple actions — argument is an array of tuples.
<form
  onSubmit={actions([
    ['event/preventDefault'],
    ['action/async-prevent', 'submit', 'submitForm'],
  ])}
>
```

```ts
function useActions(): (input: Action | Action[]) => (event?: SyntheticEvent) => void;
```

Runtime discriminator: `Array.isArray(input[0])`. An Action tuple's first element is a string (the action type); a list-of-actions has an array as its first element. No ambiguity.

The implementation closes over `useExecuteActions`, so every dispatch routes through the same pipeline as before — event placeholders, async strategies, machine actions all work unchanged.

## Rationale

### Why this is the right default

- **Terser than the inline closure.** Removes the `(e) => dispatch(...)` boilerplate, which was the most-written piece of every example.
- **Behaviour stays colocated with JSX.** Unlike bindings, you read the action right there on the element. Good for the 90% case where the dispatch belongs to one component.
- **Data-first preserved.** The action tuple is a literal expression in the JSX, fully inspectable. Same property that motivated the library in the first place ([ADR 0020](0020-design-philosophy-stateless-data-driven-uis.md)).
- **One obvious answer to the question "how do I dispatch."** Previously three; now one default + two escape hatches.

### Why single-or-array (not variadic)

User preference, but also defensible: variadic would prevent the consumer from passing a runtime-computed `Action[]` directly (they'd have to spread it). The single-or-array shape handles both:

```tsx
actions(['action/save', path, val])           // single
actions([action1, action2])                    // list
actions(buildActions(...))                     // list (from a helper)
```

### How it relates to the other dispatch APIs

| Pattern | When |
|---|---|
| `actions(input)` (this ADR) | **Default** — most event handlers |
| `useBoundActions(id, params?)` | Shared / repeated behaviour, state-chart-shaped flows |
| `useDispatch()` + closure | State-derived payloads, conditional dispatch, multi-step logic |
| `useExecuteActions()` | Low-level; rarely needed directly now |

Each existing API has a clearer place. `useDispatch` and `useExecuteActions` aren't deprecated — they're the escape hatch the user explicitly flagged as needed.

### Identity stability

Each call to `actions(input)` returns a fresh function. Same as `(e) => dispatch(...)` does today — no regression. React reattaches event listeners cheaply. Consumers who need stable identity for `React.memo`'d children can wrap once in `useMemo`, the same way they would with any inline closure.

### Why not auto-prevent rules-of-hooks naming confusion

`useActions` is named with the `use` prefix because it IS a hook (it reads context via `useExecuteActions`). The returned value `actions` is a plain function — callable in render, not subject to rules-of-hooks. This matches React's idiom (`useCallback` returns a callback; `useMemo` returns a value).

## Rejected alternatives

- **Variadic `actions(action1, action2, ...)`.** Forces the consumer to spread arrays. Rejected per the user's explicit preference for the array-or-array form.
- **Module-level `actions(...)` import (not a hook).** Can't access React context without a hook. Would require a singleton, which breaks multi-store and local-actions use.
- **Wrap `useExecuteActions` to match the new signature.** Considered; would conflate the low-level primitive with the high-level shorthand. Keep them separate so advanced use cases still have a clean low-level API.
- **Deprecate `useDispatch` / `useExecuteActions`.** They remain necessary for the escape-hatch cases. Surfacing them as "advanced" in docs is enough.

## Consequences

- **Public API surface:** `useActions` exported from `@input-actions/core`. `useLocalActions` now returns `actions` alongside the existing `dispatch` / `executeActions`. No breaking changes — old call sites continue to work; new code defaults to the new shorthand.
- **Tests:** five new cases in `packages/core/src/useActions.test.tsx` cover single-tuple form, list-of-tuples, event placeholders, the runtime discriminator, and local-hook parity.
- **Docs lead with the new API.** `docs/src/content/docs/getting-started.mdx` and the `actions-as-data` concept page both use `actions(...)`. The `CounterDemo` island uses it too.
- **Examples gradually migrate.** Existing examples (basic-form, chat, etc.) keep working; future refactors should bias toward `actions(...)`. Not a forced rewrite.

## Deferred

- **Memoised variant.** A `useActionsMemo` (or a `{stable: true}` option) that deep-compares the input and returns a cached handler. Worth it only if `React.memo` perf shows up as a real problem.
- **Action-helper composition.** `actions(save(['name'], 'event/target.value'))` using the existing tuple-builder helpers. Already works (helpers return Action tuples), but worth documenting as the typed-builder path once a concepts page covers helpers.
