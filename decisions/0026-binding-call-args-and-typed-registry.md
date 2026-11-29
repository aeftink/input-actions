---
id: 0026
title: Bound handlers read call arguments; bindings are typed via an opt-in Register
status: accepted
date: 2026-11-29
supersedes: []
superseded_by: null
tags: [api, bindings, types, dx]
---

## Context

ADR [0021](0021-action-bindings.md) shipped bindings with two deliberate limits:

1. **Handlers assumed a DOM event.** Handlers were `(event?: SyntheticEvent) => void`, and factories received only `params`. A component library's `onSelect('public')` or `onChange(min, max)` passed a plain value, which the executor treated as an event. `event/target.value` resolved to `undefined`, `event/preventDefault` threw, and nothing could read the value. The only workaround was a per-render factory param, which recreated every handler on each render (#12).
2. **Ids and params were untyped.** `useBoundActions(id: string, params?: unknown)`. A typo in an id, a missing param or a misnamed handler compiled and failed quietly at runtime (`{}` plus a warning). 0021 deferred module-augmented typing as "heavy" until usage asked for it. The RWA example now has 20 binding ids and 21 call sites.

## Decision

**Call arguments.** Handlers from `useBoundActions`, `getBoundActions` and `actions(...)` / `useActions()` are `(...args) => void`. The first argument is still forwarded as the event, so every `event/target.*` placeholder works as before. In addition:

- `event/arg` resolves to the first call argument as-is, and `event/arg.N` to the Nth (0-based). They resolve wherever other placeholders do, including inside batch members.
- Factory bindings are called as `factory(params, ...args)`.
- `extractEventData` returns `undefined` for a non-object "event", and `preventDefault` / `stopPropagation` are optional calls, so a plain value never throws.

**Typed registry.** `@input-actions/core` exports an empty `interface Register`. An app opts in once:

```ts
declare module '@input-actions/core' {
  interface Register { bindings: typeof appBindings }
}
```

`useBoundActions` is then typed against the record:

- **Ids:** `keyof` the record.
- **Params:** required when any of the entry's factories takes them. When several factories take params, the types are intersected.
- **Handlers:** exactly the entry's events. For a machine-rooted entry, each event across all modes and `default` is optional. A factory's extra parameters become its handler's signature.

Unregistered, the hook keeps the loose `(id: string, params?: unknown)` signature. `getBoundActions` is typed from the record passed to `useLocalActions`, with no registration needed.

## Rationale

- **Placeholders keep static bindings data.** ADR [0020](0020-design-philosophy-stateless-data-driven-uis.md) prefers tuples over closures. `event/arg` lets a static entry read a callback value without becoming a function. Factories get the args too, because a factory is where the typed path lives: `(p, option: Option) => ...`.
- **Forwarding `args[0]` as the event is backward compatible.** Existing DOM handlers and tests that pass event-shaped objects are unaffected. Detecting "is this a real SyntheticEvent" would have broken those fakes for no gain, so a non-event just resolves DOM placeholders to `undefined`.
- **Register, not a generic provider.** A generic `StoreProvider<B>` can't carry its type to hooks called deep in the tree; hooks only see context. Declaration merging on an exported interface is the pattern TanStack Router and others use for the same problem. It's one block in the file that already defines the record, and it costs nothing when absent. The "heavy" concern in 0021 was about forcing it on everyone; opt-in avoids that.
- **Precise error on an unknown id.** When `Id` isn't a single key, TS widens it to the full key union, and required params would surface as "Expected 2 arguments". In that case params are kept optional, so the error lands on the id.

## Rejected alternatives

- **A typed hook factory (`createBoundActionsHook<typeof appBindings>()`).** It works, but every component has to import the app's hook instead of the library's, and the untyped `useBoundActions` remains one import away. Register types the one hook everyone already uses.
- **Pass call args only to factories.** Static entries would have to become factories just to read a value, which works against 0020.
- **Typed `event/arg` values in static tuples.** The `Action` type stays untyped by design (ADR [0024](0024-path-checking-via-lint-rule.md)). The `valid-paths` lint rule skips all `event/*` placeholders as it already did, and a factory is the typed route.

## Consequences

- `useBoundActions` lost its `<P>` type parameter. A call that passed `useBoundActions<{ id: string }>(...)` explicitly must drop it; none existed in the repo.
- Handler types widen from `(event?: SyntheticEvent) => void` to `(...args: any[]) => void`. Anything that accepted the old type accepts the new one.
- The RWA example registers its record. Its build type-checks every binding call site in CI.
- `bindings.test-d.ts` holds type-level tests, run by `vitest run` (typecheck mode), which also type-checks every core test file.
