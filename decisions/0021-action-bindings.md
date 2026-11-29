---
id: 0021
title: Action bindings — defineBindings + useBoundActions
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [api, philosophy, ergonomics]
---

## Context

[ADR 0020](0020-design-philosophy-stateless-data-driven-uis.md) names "state-changes-are-data" as a load-bearing principle but doesn't say where the *data* should live. Until now the answer was "wherever the component is" — action tuples sit inline in JSX, attached to handlers. That co-locates behaviour with markup, which is good for reading a single component in isolation, but it has two costs:

1. **No registry.** There is no single place to scan to see every behaviour the app can dispatch. Audits, refactors, and codegen all have to walk the JSX.
2. **AI-assisted authoring writes the wrong shape.** When an LLM is asked to "change what happens when this checkbox toggles," it edits the JSX. With a centralised registry of behaviour the same edit is a one-line change in a data file.

Christian's article ends with `prepare-ui-data` as a pure projection but doesn't address dispatch ergonomics directly. The state-charts community treats this as solved: behaviour and transitions are defined alongside the chart, not in the components. We can borrow that posture without committing to charts.

ADR 0020 explicitly flagged this as a future ADR: *"The 'centralized bindings' pattern (action mappings co-located with the FSM-style state definitions, components reference by id only) is a more aggressive extension of these principles. Worth its own ADR if pursued."*

## Decision

Ship an **optional** action-bindings layer with three pieces:

1. **`defineBindings(record)`** — a TypeScript inference helper. Returns its argument unchanged; exists so callers get `typeof appBindings` for their own type derivations.
2. **`<StoreProvider bindings={…}>`** — provider accepts an optional `bindings` prop, parallel to `asyncHandlers` and `stateMachines`.
3. **`useBoundActions(id, params?)`** — returns the `{ eventName: handler }` map registered under `id`. Static bindings ignore `params`; factory bindings receive it.

For the local hook, the symmetric piece is **`getBoundActions(id, params?)`** returned from `useLocalActions(initialState, asyncHandlers, machines, bindings)`. It's a plain function (not a hook), which sidesteps rules-of-hooks at the call site and matches `getMachine`'s shape.

A bindings record is shaped:

```ts
defineBindings({
  // Static: a flat action list.
  'composer.draft': {
    onChange: [['action/save', ['draft'], 'event/target.value']],
  },
  // Factory: receives params at dispatch time. Use this whenever the
  // produced action depends on per-instance or per-render data.
  'todo-item': {
    onToggle: (p: { id: string }) => [
      ['action/toggle', ['todos', p.id, 'done']],
    ],
  },
})
```

Both branches terminate in the existing `executeActions` pipeline, so:

- Event placeholders (`'event/target.value'`, …) resolve normally.
- Async, machine, and batch actions all work.
- Components can freely mix inline dispatch *and* bound handlers — there is no global lock-in.

If a consumer asks for an id that isn't registered, the hook returns `{}` and a `console.warn` fires. The empty object is spread-safe — no crash on `<input {...useBoundActions('typo')} />`.

## Rationale

### Why this fits ADR 0020

The four principles are preserved:

- *Components are visual building blocks.* They still take data and render. Bound handlers go in via props or a hook call; the component does not own behaviour.
- *State changes are data.* The bindings record IS data, more so than inline tuples sprinkled across JSX. The factory form is the smallest amount of code needed to parameterise data; it returns more data.
- *UI props derive from state via pure functions.* Untouched.
- *One source of truth.* Bindings are read from context; no shadow store, no duplication.

The pattern is closer to the article spirit, not further from it. Inline dispatch already passes action data into components; bindings hoist that data into a single document.

### Key separator: dot, not slash

Bindings are keyed `'composer.draft'`, `'todo-item'`. Slashes would collide visually with action types (`'action/save'`, `'machine/transition'`). Dots read as "id within a feature" and signal the registry layer cleanly.

### Hook names

- `useBoundActions(id, params?)` — verbose and unambiguous. Returns the whole handler map; consumers destructure or spread.
- No single-event helper (`useAction`) in v1 — `useBoundActions(id).onClick` is one extra access and avoids the API surface bloat. Add later if usage shows demand.

### Static vs. factory

The factory form is the entire parameterisation story. It runs at dispatch time, so `Date.now()`, `Math.random()`, and any params threaded through the call site are all fresh per click. We considered allowing event-derived params at the factory level too, but the existing event-placeholder system (`'event/target.value'`) already covers that need declaratively, so the factory only receives the call-site `params` argument. *(Amended by [0026](0026-binding-call-args-and-typed-registry.md): factories also receive the handler's call arguments, and `event/arg` reads them in static entries.)*

### Identity / memoisation

`useBoundActions` memoises the returned handler object on `[entry, params, execute, id]`. For static bindings, all four are stable across renders → the same handler object comes back, which keeps React.memo'd children from re-rendering on parent commits. For factory bindings, `params` is usually a fresh object literal in render → memoisation is effectively per-render, which is fine for direct DOM event handlers. Consumers who want stability for memo'd children can wrap params in `useMemo`. *(Amended 2026-11-29: params are now compared shallowly via `useShallowStable`, so an inline `{ id }` with unchanged values keeps the same handlers without `useMemo`. The local `getBoundActions` caches per id under the same rule. The providers also stabilize their `stateMachines`, `asyncHandlers` and `bindings` inputs the same way. Before, an inline array or a `= {}` default rebuilt the dispatch chain, and with it every handler, on every render.)*

### Types

`BindingsRecord` is `Record<string, Record<string, ActionBinding>>`. Strong typing on event names / id-restricted keys requires either module augmentation (forces a global declaration site) or a generic `StoreProvider` (poisons the React tree's typing). We opted for loose runtime keys + the user-defined `typeof appBindings` for their own derivations. Module-augmented variants can be added later without breaking the v1 API. *(Added in [0026](0026-binding-call-args-and-typed-registry.md) as an opt-in `Register` interface.)*

### Coexistence

Both columns in `examples/bindings/` share one store. Toggling a todo on the *inline* side updates the *bindings* side instantly — the proof that there is no second dispatch path, just a different authoring surface on top of the same executor.

## Rejected alternatives

- **One-style-only.** Mandating bindings everywhere would force users into an extra indirection layer for one-off behaviours. ADR 0020 explicitly preserves colocation as legitimate. We chose "opt-in, both viable."
- **Strict key typing via module augmentation.** Real typing of `useBoundActions('profile.name')` would need consumers to `declare module '@input-actions/core'` to register their record. Useful but heavy; deferred until usage signals it's wanted.
- **Hook returns a single handler.** Returning the whole map matches how consumers spread props on DOM elements and pays for the cases where one element listens to multiple events.
- **Bindings own dispatch.** A `bindings.fire('todo-item.onToggle', {id})` API would skip the React-hooks layer. We kept the React-shaped surface so it composes with `useStore`, `useDispatch`, and component memoisation; the imperative shape can be added later as a separate utility if needed.

## Consequences

- **Public API surface:** `defineBindings`, `useBoundActions`, and `BindingsRecord`/`ActionBinding`/`BindingEntry` types exported from `@input-actions/core`. `StoreProvider` gains an optional `bindings` prop. `useLocalActions` gains an optional 4th argument and a `getBoundActions` returned function. All optional — no migration for existing consumers.
- **New example** at `examples/bindings/` shows inline and bindings side-by-side, sharing one store.
- **Tests** in `packages/core/src/bindings.test.tsx` cover static resolution, factory params, missing-id warnings, coexistence with inline, and event-placeholder routing.
- **Inline patterns remain idiomatic.** Existing examples are unchanged. The library is now two-style; ADR 0020's spirit is intact.

## Deferred

- **Machine-aware bindings** — `{ when: { machine: 'wizard', mode: 'reviewing' } }` to gate behaviour by machine state. The plumbing fits the existing `MachineExecutionContext.getCurrentState`, but the design space (precedence, overrides, debug) is large enough to warrant its own ADR after the basic pattern has been exercised.
- **Bindings inspector / devtools panel** — listing every registered id and its actions, with a "fire this" button. Useful but orthogonal to the v1 API.
- **`useAction(id, event)` convenience hook** — re-evaluate after the basic pattern is in use; the single-call site `useBoundActions(id).onClick` is one access and may not justify a dedicated hook.

## What this enables

A small registry now describes every behaviour the app can take. A reviewer reads `appBindings.ts` end-to-end in 60 seconds. An LLM rewriting "change the submit flow" edits one file. A devtools layer that lists every bound id is a single component away. None of it costs the principles of ADR 0020.
