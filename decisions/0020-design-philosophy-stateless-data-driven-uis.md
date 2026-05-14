---
id: 0020
title: Design philosophy — stateless, data-driven UIs
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [philosophy, design, meta]
---

## Context

The library's design philosophy has been implicit in the implementation — visible in the code, never stated. This ADR records it explicitly. The motivation comes from two articles that frame the problem space input-actions was built to address:

- Abhinav Omprakash, [*What makes frontend development tricky*](https://www.abhinavomprakash.com/posts/what-makes-frontend-development-tricky/) — walks through building a date validation form and shows the spiral of complexity: component-local state, callback cascades, prop drilling, ad-hoc state synchronization, re-render storms, a continuation-passing-style hack for cross-field validation.
- Christian Johansen, [*Stateless, data-driven UIs*](https://cjohansen.no/stateless-data-driven-uis/) — Christian's response. Solves the same problem with a single global atom, action tuples as data, and a pure `prepare-ui-data` function. Components are visual building blocks that take data and render.

input-actions is the TypeScript-React expression of Christian's approach. The convergence is concrete: same action-tuple shape, same event placeholder convention, same executor pattern, same emphasis on pure derivation.

## Decision

The library is designed around four principles, drawn directly from the articles. They take precedence over feature requests or design proposals that contradict them.

1. **Components are visual building blocks.** They take data and render. They do not manage state, decide when to validate, or own behavior.
2. **State changes are data, not callbacks.** Action tuples like `['action/save', ['user', 'name'], 'event/target.value']` describe what should happen. A small executor interprets them.
3. **UI props derive from state via pure functions.** Whatever logic decides "is this button enabled?" or "what error message goes here?" lives in pure functions, not components.
4. **One source of truth.** Either a single store (global) or a single `useLocalActions` state (component-scoped). No hidden state in closures, no manual synchronization between components.

Future design decisions should be evaluated against these principles. A proposal that adds state-management ergonomics at the cost of any of them needs to argue explicitly for the tradeoff.

## Rationale

### Why these articles

Abhinav's piece is the most honest sustained walkthrough of why "just use components with local state" doesn't scale. He doesn't argue *against* the pattern — he tries it, then keeps fixing the symptoms (extract state up, add callback handlers, build a subscription system, hack continuation passing). The arc itself is the argument: small-scale complexity compounds into structural problems.

Christian's piece is what the alternative looks like. ~30 lines of machinery, pure UI components, and a `prepare-ui-data` function. Same problem; vastly less incidental complexity.

Together they map the failure modes that input-actions is built to avoid.

### What we already implement (literal alignment)

| Article principle | input-actions implementation |
|---|---|
| Components emit data, not callbacks | `dispatch(['action/save', path, value])` — the dispatch wrapper is a React-API requirement; the action inside is data |
| Event handlers are data with late binding | `'event/target.value'` placeholders, resolved by `extractEventData` at dispatch time |
| A small executor interprets actions | `executeActions` + `applyAction` — switch over action types, side-effect by name |
| One source of truth for state | `StoreProvider` + `useStore`, or `useLocalActions` |
| Pure functions derive UI props | Selector-based `useStore(s => ...)` distributes Christian's `prepare-ui-data` across components; example in `examples/date-form/` shows the centralized form |
| State synchronization via shared state, not callbacks | All examples — components write to the same store slices; no `on-error`/`on-error-resolved` callback patterns |

The action tuple shape literally matches: Christian writes `[:action/save [:field :value] :event/target.value]`; we write `['action/save', ['field', 'value'], 'event/target.value']`. Keywords-vs-strings is the only difference.

### What we add to the articles' baseline

Christian's example is sync-only. We extended the same model into:

- **Async actions** ([0002](0002-async-lifecycle-in-store-via-shared-executor.md), [0005](0005-action-level-async-options.md)) — `['action/async-prevent', opId, handlerName, ...args]`. Handler referenced by name; concurrency strategy declared as data.
- **State machines** ([0006](0006-machine-actions-in-useLocalActions.md), [0010](0010-state-machine-validator-in-core-fsm.md)) — machine definitions are data; transitions are dispatched tuples.
- **Selector-based subscriptions** ([0013](0013-selector-based-subscriptions.md)) — per-component slice subscriptions that respond to the same re-render concerns Abhinav documents at length.
- **Multiple adapters** ([0018](0018-scoped-packages.md)) — same action vocabulary against five different backing stores.

All additions preserve principle 2 (state changes are data). None of them required components to grow behavior or local state.

### Where we deliberately diverge

- **JSX components instead of data-shaped templates** (Hiccup, Replicant). React is the target; the component model isn't going to change. Christian's approach generalizes beyond rendering libraries; ours is bound to React. Worth naming as a deliberate boundary, not a regression.
- **Distributed selectors instead of one centralized `prepare-ui-data`.** Both are pure `state → UI props`. Christian's single-function approach re-runs prepare on every state change and lets the rendering library diff. Ours uses per-component selectors so React can skip re-renders precisely. The `examples/date-form/` example shows the centralized form because it most closely mirrors the article; the other examples show the distributed form because that's the React-idiomatic shape.
- **Components dispatch via a tiny lambda wrapper.** `onChange={(e) => execute(actions, e)}`. React's API requires a function; we can't eliminate the wrapper. The action data inside the wrapper is what matters; the wrapper itself is a React-platform tax.

### What this rules out

A few design moves the principles explicitly reject:

- **Imperative refs as state.** No `useRef`-managed counters or flags that drive UI behavior. State goes in the store (or `useLocalActions`'s React state).
- **Component-private validation logic.** Validation rules live in pure functions called by `prepareUIData` (or the equivalent), not in components.
- **Callback cascades between siblings.** No `onError` → parent → `onErrorResolved` patterns. Siblings coordinate via the store.
- **Hidden subscription side-effects in components.** No `useEffect(() => store.subscribe(...))` ad-hoc plumbing. Components subscribe via the framework's hooks; if they need to react to state outside React, that's an adapter-specific concern (e.g., MobX's `autorun` on `getBox()` — [0019](0019-mobx-adapter.md)).

## Rejected alternatives

- **No design statement.** What we had until now. The philosophy was implicit. A future contributor wonders "why is the action tuple this shape and not a more conventional dispatcher API?" and there's nowhere to point them. Recording is cheap; not recording is a coordination tax forever.
- **Document only in the README.** Useful for adopters but loses the load-bearing function ADRs serve — "this decision is referenceable, immutable, and supersedable." Future design conversations need an artifact to argue against, not a marketing page.
- **Adopt the articles' implementations verbatim.** Tempting (the `prepare-ui-data` pattern is elegant) but it's a Clojure/dumdom-specific shape. Our React translation already does the equivalent work distributed across selectors; forcing a single function would lose the per-component re-render scoping we get from `useSyncExternalStoreWithSelector` ([0013](0013-selector-based-subscriptions.md)).

## Consequences

- **A new example** at `examples/date-form/` directly mirrors Christian's solution: pure `prepareUIData(state)` function returns the entire prop tree, components are visual-only, action tuples flow as data through props. The example's README links both source articles and frames it as "the article example in TypeScript-React."
- **The root README** gains the new example in its layout listing.
- **Future design decisions** should cite this ADR when evaluating whether a proposal aligns with or deviates from the philosophy. Deviations need explicit argument.
- **The "actions as props" pattern** (a potential helper letting components accept action arrays directly instead of callbacks) is consistent with this philosophy and could ship as an optional convenience; not implemented yet because the current inline `onClick={() => execute(actions)}` form is fine in practice.
- **The "centralized bindings" pattern** raised in conversation (action mappings co-located with the FSM-style state definitions, components reference by id only) is a more aggressive extension of these principles. Worth its own ADR if pursued — the same indirection-vs-locality tradeoff applies as inline CSS vs. global stylesheets.

## What the library is, in one paragraph

input-actions is a TypeScript-React library that lets you write the kind of state-management code Christian Johansen describes in *Stateless, data-driven UIs*. State lives in one place. UI is a pure projection from state. Every state change is a data tuple that a small executor interprets. Components are visual building blocks. Across five adapters, two integration patterns (local hook, global provider), async with concurrency control, and built-in state machines, the underlying mental model never changes — and that's the point.
