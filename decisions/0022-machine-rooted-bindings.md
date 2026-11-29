---
id: 0022
title: Machine-rooted bindings — entry shape per FSM mode
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [api, philosophy, ergonomics, machines, bindings]
---

## Context

[ADR 0021](0021-action-bindings.md) shipped action bindings as a Phase 1 API: a flat `{ event → ActionBinding }` map per id, registered via `defineBindings`, consumed via `useBoundActions(id, params?)`. The same ADR deferred *machine-aware* bindings, calling out that the design space (precedence, overrides, debug) was large enough to need its own decision.

Phase 2's question: how does a binding express "this button does X in mode A, Y in mode B"? Three alternatives surfaced in discussion before we landed on the shape recorded here.

| Option | Shape | Where the mode lookup lives |
|---|---|---|
| A — variants array | `id: [{ when: {machine, mode}, onClick: [...] }, ...]` | per-variant, with first-match precedence |
| B — factory escape hatch | `onClick: (_, ctx) => mode === '…' ? [...] : [...]` | imperative inside the factory |
| C — `byMode` sugar over B | `onClick: byMode('m', { editing: [...], reviewing: [...] })` | helper-encapsulated; still factory-based at runtime |
| **D — machine-rooted entry** | `{ machine: 'm', modes: { editing: { onClick: [...] }, reviewing: {…} } }` | structural; entry root names the machine, mode names are object keys |

## Decision

Adopt **Option D**. A bindings entry is a discriminated union: either the Phase 1 flat event map or a machine-rooted shape with `machine`, `modes`, and optional `default`. `useBoundActions` subscribes to the named machine's mode slice and returns the event map for the current mode (falling back to `default`, then `{}`).

```ts
defineBindings({
  // Phase 1 flat-event entry — unchanged.
  'composer.draft': {
    onChange: [['action/save', ['draft'], 'event/target.value']],
  },

  // Phase 2 machine-rooted entry — handlers vary with `wizard.mode`.
  'wizard.controls': {
    machine: 'wizard',
    modes: {
      editing: {
        onPrimary: [['machine/transition', 'wizard', 'reviewing']],
        onCancel: [['action/reset']],
      },
      reviewing: {
        onPrimary: [['machine/transition', 'wizard', 'submitted']],
        onBack: [['machine/transition', 'wizard', 'editing']],
      },
    },
    default: { onPrimary: [['machine/force', 'wizard', 'editing']] },
  },
});
```

```ts
type EventBindingMap = Record<string, ActionBinding>;

interface MachineRootedBindingEntry {
  machine: string;
  modes: Record<string, EventBindingMap>;
  default?: EventBindingMap;
}

// Reorder matters: TS narrows on the `machine` discriminator before falling
// through to the index-signature event map.
type BindingEntry = MachineRootedBindingEntry | EventBindingMap;
```

Resolution at hook time:

1. Look up `entry = bindings[id]`. Missing → warn + `{}`.
2. If `'machine' in entry`, read `mode = state[entry.machine]?.mode` via `useStore` (subscribes for re-render).
3. Pick `modes[mode] ?? default ?? {}`.
4. Build handlers from the resulting event map.

For `useLocalActions.getBoundActions(id, params?)`, step 2 reads from the in-scope local state at call time — no subscription needed because the function reruns on every render.

## Rationale

### Why D over A/B/C

- **State-chart-shaped reading.** Machine-rooted entries read top-down like the FSM definition itself: name the machine once, enumerate the modes, declare what each mode allows. A reviewer asking "what can happen in the reviewing mode?" finds it in one place.
- **Mode names as object keys.** Future TypeScript work can enforce exhaustiveness against the machine's `states` record (Phase 1's variants array could not — `when.mode` was just a string).
- **Default field has a name.** Compared to A's "the variant without `when`," `default` is explicit and grep-able.
- **Multiple events per mode group naturally.** A reviewer seeing two transitions out of the same mode reads them together. Option C's `byMode` sugar would require one `byMode` call per event, repeating the machine name.
- **Returned handler set reflects the mode.** A subtle but real benefit: in mode `submitted` with no entry and no `default`, `useBoundActions(...)` returns `{}`. Consumers can render conditionally on the presence of a handler (`handlers.onReset && <button…/>`), which makes the binding registry the authoritative source for "what controls exist when." Option C resolved at dispatch time, so handlers always existed; D's render-time resolution is more declarative.

### What we give up

- **Mixed-mode entries.** An entry can't be both flat-events AND machine-rooted in one shape. If you want some always-fire events and some mode-gated events on the same logical component, split into two ids. We considered allowing both at once with a merge rule but rejected it: the type union becomes bushier and the merge semantics aren't obvious. Splitting reads better in the registry anyway.
- **Single machine per entry.** Multi-machine composition (AND/OR across two FSMs) isn't expressible in v2. Deferred to future work; the inner factory escape hatch (below) covers most real cases.
- **Conditions beyond machine mode.** D only gates on FSM mode. For "this button only works for admins," or "disable when async op is loading," the factory escape hatch remains:

```ts
'admin.danger': {
  onClick: (p: { role: string; opStatus?: string }) =>
    p.role === 'admin' && p.opStatus !== 'loading'
      ? [['action/save', ['danger'], true]]
      : [],
}
```

Consumer threads state-derived values through `params`:

```tsx
const role = useStore(s => s.user.role);
const opStatus = useAsyncOperation('dangerous-op').status;
const handlers = useBoundActions('admin.danger', { role, opStatus });
```

The factory stays pure (no implicit state-read context); state-awareness flows in as data. Same separation of concerns Phase 1 established — the binding describes what *can* happen, the component decides *when* to trigger it.

### Type-union ordering matters

`type BindingEntry = MachineRootedBindingEntry | EventBindingMap`, with machine-rooted *first*. TypeScript narrows discriminated unions by trying members in order; the `EventBindingMap`'s index signature would swallow any object before TS got a chance to spot the `machine` discriminator. Worked through a real consumer-side compile error to land on this — recording so future contributors don't reorder.

### Subscription cost

The hook subscribes to `state[machineName]?.mode` for machine-rooted entries — one extra `useStore` call per `useBoundActions` invocation. Flat entries select `undefined` and never re-render on mode changes. The cost is bounded and matches what a component would do manually if it consumed mode separately.

## Rejected alternatives

- **Option A — variants array with `when` clauses.** Verbose. Repeats the machine name per variant. First-match precedence is harder to skim than a mode-keyed object. The fallback-as-"variant without when" form was clever but reads worse than D's named `default`.
- **Option B — factory-with-context.** Smallest API delta but imperative: codegen and audit tools can't easily tell which modes a binding handles. Kept as the escape hatch for non-mode conditions via Phase 1's existing pure-factory signature (caller threads params).
- **Option C — `byMode` sugar.** Same readability as A inside one event, but loses D's "multiple events per mode in one block" property. We'd need it once per event, repeating the machine name. The byMode primitive can be added later as a thin wrapper around a factory if usage signals demand; not shipped in v2.
- **Mixed-mode merging within one entry.** Considered: an entry has flat events AND `machine`/`modes`, and the runtime merges flat-events with the current mode's events (mode wins on conflict). Rejected: merge semantics aren't obvious to readers, and splitting into two ids is cleaner. Revisit if registry sizes balloon.
- **Multi-machine via array `machines: [['m1','editing'],['m2','active']]`.** AND/OR composition adds enough design surface to merit its own ADR. Single-machine covers the state-chart-component case we're optimising for.

## Consequences

- **Public API surface:** `MachineRootedBindingEntry` and `EventBindingMap` exported from `@input-actions/core` alongside the Phase 1 types. `BindingEntry` widens to a discriminated union (machine-rooted first). `useBoundActions` gains an internal `useStore` call for mode subscription; `getBoundActions` reads mode from local state at call time. No breaking changes — Phase 1 entries continue to work unchanged.
- **`bindings.ts` exposes `isMachineRooted(entry)` and `selectEventMap(entry, mode)`** as internals adapter authors can reuse (they share the resolution logic between provider and local hook).
- **Tests:** six new cases in `packages/core/src/bindings.test.tsx` cover (1) handlers reflect current mode, (2) handler-set shape changes across modes, (3) `default` fallback for unenumerated modes, (4) no-match returns `{}`, (5) factory escape hatch via caller-passed params, (6) local-hook parity. Phase 1 tests unchanged.
- **Example:** `examples/bindings/` gains a `WizardSection` below the existing two-column todo demo. Three modes; the rendered controls change as the machine transitions.

## Deferred

- **Mode-key exhaustiveness checks.** Once `defineBindings` can take a generic over the registered `StateMachineDefinition`, `modes` can be typed as `Record<keyof States, EventBindingMap>` and a missing key flagged at compile time. Requires plumbing the machine type through the provider. *(Partly addressed 2026-11-29 at runtime: the providers run `validateBindings` when their bindings or machines change. They warn about an unknown machine or a `modes` key that isn't one of its states, which would otherwise silently yield no handlers. Modes left uncovered with no `default` are treated as deliberate gating and logged only at debug. `validateBindings` is exported for app tests. The compile-time version is still deferred.)*
- **Multi-machine gating.** `machines: { a: 'editing', b: 'active' }`-style entries for AND across two FSMs.
- **`byMode` sugar.** Optional helper for the simple "one event, branch by mode" case where machine-rooted entry would be overkill. Add if usage signals demand.
- **Mixed-mode merging.** Combining flat-events with mode-rooted within one entry. Deferred pending a real-world case where splitting hurts.
- **Bindings devtools panel.** Listing every registered id, its current resolved handler set, and a fire button. Orthogonal to the v2 shape; can land any time.

## What this enables

The bindings registry now expresses *what controls exist per state*. A reviewer reads `wizard.controls` and sees the entire state machine's UI surface in one block. An LLM rewriting "what happens when the user clicks Submit in reviewing mode" edits one line. The handler set returned to a component reflects the current state, so JSX conditionals (`handlers.onCancel && …`) become the natural way to render mode-appropriate controls — declarative, no per-mode branching in components.
