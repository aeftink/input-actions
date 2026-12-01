# Decision log

Sequentially numbered ADRs. See [0000](0000-decision-log-format.md) for the format and conventions. Status transitions, never edits — to change a decision, add a new one with `supersedes: [NNNN]`.

| ID | Title | Status | Date | Tags |
|---|---|---|---|---|
| [0000](0000-decision-log-format.md) | Decision log format | accepted | 2026-05-06 | meta |
| [0001](0001-tooling-refresh.md) | Tooling refresh — TS ES2022, vitest, oxlint | accepted | 2026-05-09 | tooling, build, tests |
| [0002](0002-async-lifecycle-in-store-via-shared-executor.md) | Async lifecycle in store via shared executor | accepted | 2026-05-08 | async, architecture, store |
| [0003](0003-refs-based-in-flight-tracking.md) | Refs-based in-flight tracking for async concurrency | accepted | 2026-05-09 | async, concurrency, react |
| [0004](0004-cancel-drops-queued-backlog.md) | Cancel strategy drops the queued backlog | accepted | 2026-05-09 | async, semantics |
| [0005](0005-action-level-async-options.md) | Action-level AsyncOptions for onSuccess / onError | accepted | 2026-05-09 | async, api |
| [0006](0006-machine-actions-in-useLocalActions.md) | Machine actions supported in useLocalActions | accepted | 2026-05-09 | machines, hooks, parity |
| [0007](0007-layer-1-hook-tests-defer-browser-tests.md) | Layer 1 hook tests now, defer Playwright/browser tests | accepted | 2026-05-09 | testing, strategy |
| [0008](0008-async-state-as-lifecycle-metadata.md) | _async is lifecycle metadata, not a data cache | accepted | 2026-05-11 | async, design, philosophy |
| [0009](0009-actiontype-derived-from-action-union.md) | ActionType derived from Action[0] | accepted | 2026-05-12 | types, api |
| [0010](0010-state-machine-validator-in-core-fsm.md) | StateMachineValidator lives in core/fsm.ts, not types.ts | accepted | 2026-05-12 | structure, types |
| [0011](0011-logger-gating-in-executeActions.md) | Logger gating in executeActions with explicit level mapping | accepted | 2026-05-12 | observability, logging |
| [0012](0012-sequence-fires-onenter-onexit-hooks.md) | machine/sequence fires onEnter and onExit hooks per step | accepted | 2026-05-13 | machines, semantics |
| [0013](0013-selector-based-subscriptions.md) | Selector-based subscriptions via useSyncExternalStoreWithSelector | accepted | 2026-05-13 | hooks, performance, react |
| [0014](0014-pnpm-turbo-monorepo.md) | pnpm + turbo monorepo with lib in packages/ | accepted | 2026-05-13 | tooling, monorepo, structure |
| [0015](0015-shared-applyAction-pure-reducer.md) | Shared applyAction pure reducer across adapters | accepted | 2026-05-13 | adapters, structure |
| [0016](0016-jotai-adapter.md) | Jotai adapter wraps state in a single root atom | accepted | 2026-05-13 | adapters, jotai |
| [0017](0017-thing-adapter-built-in-undo-redo.md) | thi.ng/atom adapter with built-in undo/redo via History | accepted | 2026-05-14 | adapters, thi.ng, undo-redo |
| [0018](0018-scoped-packages.md) | Scoped packages — @input-actions/<name> | accepted | 2026-05-14 | packaging, structure, monorepo |
| [0019](0019-mobx-adapter.md) | MobX adapter — observable.box with getBox() escape hatch | accepted | 2026-05-14 | adapters, mobx |
| [0020](0020-design-philosophy-stateless-data-driven-uis.md) | Design philosophy — stateless, data-driven UIs | accepted | 2026-05-14 | philosophy, design, meta |
| [0021](0021-action-bindings.md) | Action bindings — defineBindings + useBoundActions | accepted | 2026-05-14 | api, philosophy, ergonomics |
| [0022](0022-machine-rooted-bindings.md) | Machine-rooted bindings — entry shape per FSM mode | accepted | 2026-05-14 | api, philosophy, ergonomics, machines, bindings |
| [0023](0023-useActions-canonical-dispatch.md) | useActions — canonical dispatch API for event handlers | accepted | 2026-05-14 | api, ergonomics, dispatch |
| [0024](0024-path-checking-via-lint-rule.md) | Path checking via a type-aware lint rule, not a generic Action type | accepted | 2026-11-28 | types, tooling, lint, performance, dx |
| [0025](0025-machine-timers-and-initial-mode.md) | Machine timers are scoped to the state visit; initialState is the fallback mode | accepted | 2026-11-29 | machines, async, timers, ssr |
| [0026](0026-binding-call-args-and-typed-registry.md) | Bound handlers read call arguments; bindings are typed via an opt-in Register | accepted | 2026-11-29 | api, bindings, types, dx |
| [0027](0027-machine-scope.md) | Machines are flat, target-named and store-backed; statecharts are out of scope | accepted | 2026-11-29 | machines, scope, philosophy |
| [0028](0028-esm-only-packages.md) | Packages ship as native ESM only | accepted | 2026-11-30 | packaging, build, tooling |
| [0029](0029-release-process.md) | Lockstep releases with Changesets, published from CI by trusted publishing | accepted | 2026-11-30 | packaging, release, tooling, ci |
| [0030](0030-public-api-trim.md) | Deprecate accidental exports; add core/adapter and configureLogging | accepted | 2026-12-01 | api, packaging, logging |
| [0031](0031-api-surface-and-semver.md) | Track the public API in checked-in reports; semver and deprecation policy | accepted | 2026-12-01 | api, release, tooling, ci |
