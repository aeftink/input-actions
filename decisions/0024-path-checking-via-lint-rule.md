---
id: 0024
title: Path checking via a type-aware lint rule, not a generic Action type
status: accepted
date: 2026-11-28
supersedes: []
superseded_by: null
tags: [types, tooling, lint, performance, dx]
---

## Context

Actions are data tuples (`['action/save', ['draft', 'amount'], v]`, see ADR [0020](0020-design-philosophy-stateless-data-driven-uis.md)), and the `Action` union types a path as `string[]`. That keeps actions serialisable and easy to compose, but `tsc` accepts `['draft', 'amont']` and a `number` saved into a `string` slot. We want those mistakes caught before runtime without giving up the data-first API.

There are two places the check can live. One is the type system: make `Action` generic over the state, with every valid path enumerated. The other is a lint pass that asks the TypeScript checker about the paths actually written.

## Decision

Check paths with `@input-actions/eslint-plugin`'s `valid-paths`, a type-aware ESLint rule run in CI and through `turbo lint`. `Action` stays untyped (`string[]` paths). Oxlint remains the general-purpose linter (ADR [0001](0001-tooling-refresh.md)). This adds one single-purpose ESLint pass and doesn't replace oxlint.

## Rationale

- **Cost grows with the paths you write, not with the size of the state type.** The rule visits only action tuples and core helper calls. For each one it walks the written segments, asking the checker whether each property exists. It never enumerates the state. A generic `Action<S>` has to build a union of every `[path, value]` pair of `S`, and that union grows with every field, `Record`, array and union member. Every action array is then checked against it.
- **Measured on the RWA example** (`bench/gen-path-typing-bench.mjs`, `tsc --incremental false --extendedDiagnostics`). "10× state" is a type whose fields are ten copies of `AppState`. All other numbers are the extra cost over the RWA without the benchmark file (13.5k instantiations, 0.24s check):

  | Approach | Instantiations (state / 10× state) | Check time with 300 tuples (state / 10× state) |
  |---|---|---|
  | Lint rule | 0 (not in `tsc`) | rule time 10–13ms, flat |
  | Per-call generic helper (`save<S>()(path, v)`) | +1.3k / +1.8k | ≈ 0 / ≈ 0 |
  | Generic `Action<S>`, all paths enumerated | **+12k / +107k** | **+0.06s / +0.50s** |

  The enumerated union's cost scaled with the size of the state type (9× more instantiations for a 10× state). The cost of the walk-based approaches didn't depend on the state type's size. The union cost lands in the editor on every keystroke, not just in CI.
- **More accurate.** The rule resolves types through the real checker, so `Record<FeedTab, T>` with a `FeedTab`-typed variable, optional and nullable fields, and literal-union values all behave as `tsc` would. The straightforward enumerated `Paths<S>` type rejected a valid `['transactionOrder', tab]` path, because it lists each literal key separately while the variable's type is the union. Its errors were also unreadable (`… | ... 77 more ... | [...]`). The rule reports the segment, the type and the path.
- **No API change.** A typed `Action<S>` would have to reach bindings, handlers, machine definitions, `onSuccess` lists and helpers. Because bindings are declared outside the provider, `defineBindings` would need a curried `defineBindings<AppState>()(…)`. The lint rule needs no changes to existing code.
- **Oxlint can't host it.** Oxlint doesn't run custom type-aware rules. The rule needs `@typescript-eslint`'s parser services and type checker, so it lives in a single-rule ESLint config next to oxlint.

### Sub-decision: verify what's verifiable, skip the rest

Paths held in variables, paths built with spreads, computed `merge` keys and `event/…` placeholders are skipped without a report. False positives on dynamic code would push users to disable the rule. Silent skips keep it trustworthy, and its coverage is documented in the plugin README.

### Sub-decision: core helpers are checked by import, not by name

`save(['draft', 'amount'], v)` is checked only when `save` is a named import from `@input-actions/core`. An unrelated local `save()` is ignored.

## Rejected alternatives

- **Generic `Action<S>` with every path enumerated.** Its cost grows with the state type, as measured above. It also rejects valid union-typed segments, gives unreadable errors, and is a breaking API change.
- **Template-literal dotted paths (`'draft.amount'`).** Same enumeration cost, plus it changes the tuple shape that every adapter and the reducer (ADR [0015](0015-shared-applyAction-pure-reducer.md)) consume.
- **Runtime validation only.** That catches typos after they ship, and costs time on every dispatch.

## Consequences

- Path safety depends on running lint. `turbo lint` builds the plugin first and runs it for the RWA example (`input-actions-rwa-example#lint`). Apps have to add the rule to CI themselves, and the README says so.
- Type-aware ESLint loads the TypeScript program on each run, about 1s for the RWA. That's acceptable in CI and before commits, and slower in the editor than oxlint.
- Machine names and modes (`['machine/transition', 'draft', 'bogus']`) aren't checked. Covering them needs typed or discoverable state machine definitions, which would be a separate decision.
- **Follow-up:** opt-in typed helpers that walk only the written path (the "per-call generic helper" row) are cheap enough to add later for compiler feedback in the editor. The lint rule stays the complete check.
