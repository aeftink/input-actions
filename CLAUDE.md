# Working in this repo

React state library where every state change is a data tuple (`['action/save', path, value]`) rather than a callback. Same action syntax for component-local state (`useLocalActions`) and global stores (`StoreProvider` + Simple/Redux/Zustand adapters). Includes async with concurrency control and built-in finite state machines.

This is a **pnpm + turbo monorepo**. Library lives in `packages/input-actions/`; examples and docs are workspace packages.

## Layout

```
/                                ← workspace root (private, not publishable)
├── packages/
│   ├── core/                    ← @input-actions/core — hooks, executor, machines, SimpleStore, applyAction
│   │   └── src/
│   │       ├── core/{executeActions,asyncExecutor,eventExtraction,fsm}.ts
│   │       ├── hooks/useLocalActions.ts
│   │       ├── store/{StoreProvider.tsx,types.ts,applyAction.ts,adapters/SimpleAdapter.ts}
│   │       ├── actions/helpers.ts       Tuple-building helpers.
│   │       ├── form/validation.ts       Sync field validators.
│   │       ├── utils/{logger,path.utils}.ts
│   │       ├── types.ts                 Action tuple union, AsyncOptions, FSM types.
│   │       └── index.ts                 Public API.
│   ├── redux/                   ← @input-actions/redux  — adapter; peerDep @reduxjs/toolkit
│   ├── zustand/                 ← @input-actions/zustand — adapter; peerDep zustand
│   ├── jotai/                   ← @input-actions/jotai   — adapter; peerDep jotai
│   ├── thi-ng/                  ← @input-actions/thi-ng  — adapter; peerDep @thi.ng/atom
│   ├── mobx/                    ← @input-actions/mobx    — adapter; peerDep mobx
│   ├── timers/                  ← @input-actions/timers  — useClock / useCountdown / useExpiry / useTimeAgo
│   ├── eslint-plugin/           ← @input-actions/eslint-plugin — type-aware `valid-paths` rule (ADR 0024)
│   └── integration-tests/       ← @input-actions/integration-tests — private; cross-adapter test suite
├── examples/{basic-form, global-state, redux, chat-cart, jotai, thing}/   ← workspace packages
├── docs/                        ← placeholder workspace (framework TBD)
├── decisions/                   ← ADRs (see decisions/README.md)
├── CLAUDE.md                    ← this file
├── package.json                 ← workspace root
├── pnpm-workspace.yaml
└── turbo.json
```

Examples consume scoped packages via `"@input-actions/core": "workspace:*"` plus whichever adapter they need (`@input-actions/redux`, etc.). pnpm symlinks each. Changes in any package are picked up on the next build, in dep order (core first via turbo's `^build`).

Cross-package integration tests (parametrized over every adapter) live in `packages/integration-tests/` — a private workspace that devDeps on core + every adapter. This setup avoids the dependency cycle that would exist if core devDeps on adapter packages and adapters peerDep on core.

## Commands

```sh
corepack enable                  # one-time, enables pnpm via Node's bundled corepack
pnpm install                     # install all workspace deps

# From the workspace root (orchestrated by turbo):
pnpm build                       # builds lib → then examples (dependency-ordered)
pnpm test                        # vitest in the lib package
pnpm lint                        # oxlint across packages + examples; RWA also runs the type-aware path lint
pnpm test:e2e                    # Playwright smoke tests against the RWA's production build (examples/RWA/e2e/)
pnpm dev                         # turbo dev (persistent, e.g. vite dev servers)

# The workspace is on the current major of each peer (React 19, Zustand 5, Redux Toolkit 2).
# CI's floor jobs re-run build + test with one peer pinned to its oldest
# supported version; names are in scripts/pin-peer.mjs. Locally:
node scripts/pin-peer.mjs react-18 && pnpm install --no-frozen-lockfile && pnpm build && pnpm test
git checkout pnpm-workspace.yaml pnpm-lock.yaml && pnpm install   # undo

# Filter to a single package:
pnpm --filter @input-actions/core test
pnpm --filter @input-actions/integration-tests test
pnpm --filter input-actions-chat-cart-example dev
pnpm --filter @input-actions/redux build
pnpm --filter @input-actions/eslint-plugin test   # RuleTester suite
pnpm turbo run lint --filter=input-actions-rwa-example   # builds the plugin, then path-lints the RWA
```

### Public API

`api/` holds an api-extractor report for every published entry point. After changing an export or an exported signature, run `pnpm build` then `pnpm api:update` and commit the report; CI's `pnpm api:check` fails otherwise. Deprecate instead of removing, mark unsettled APIs `@beta` with a reason, and follow the semver rules in [0031](decisions/0031-api-surface-and-semver.md).

`pnpm size` (after `pnpm build`) checks each published entry point, minified and gzipped, against its budget in `.size-limit.json`. CI runs it in the `packages` job. If a change goes over, raise the limit in the same PR only when the growth is worth it.

### Releasing

Every `@input-actions/*` package releases at one version (Changesets `fixed` group). A PR that changes a published package adds a changeset with `pnpm changeset` (or `pnpm changeset --empty` for no release). Merging to main opens or updates the "Version Packages" PR, and merging that publishes from `.github/workflows/release.yml`. Don't edit package versions or `CHANGELOG.md` by hand. See [0029](decisions/0029-release-process.md).

Turbo's `dependsOn: ["^build"]` for build/test means adapter packages build after core, and examples build after their adapter deps. Dependency order is automatic.

### Working inside a package

```sh
cd packages/core
pnpm test          # vitest scoped to core's test suite
pnpm build         # tsc → dist/
pnpm clean         # rimraf dist
```

**Path checking** lives in `packages/eslint-plugin/` as a lint rule, deliberately not in the `Action` type — enumerating paths in the type system scales with state size (measured in [0024](decisions/0024-path-checking-via-lint-rule.md)). Don't make `Action` generic over state. When adding a path-taking action verb, add it to `PATH_ACTIONS` (and `HELPER_ACTIONS` if it has a helper) in the plugin.

**Typed bindings**: `useBoundActions` is typed through the opt-in `Register` interface (the RWA registers `appBindings`). The type machinery lives in `bindings.ts`, with type tests in `bindings.test-d.ts`, which `vitest run` checks. Handlers take any call arguments; `event/arg(.N)` reads them ([0026](decisions/0026-binding-call-args-and-typed-registry.md)).

Adapter packages (`packages/{redux,zustand,jotai,thi-ng}/`) have `build`, `clean`, and `lint` only — they have no unit tests of their own; the parametrized integration suite in `packages/integration-tests/` covers them.

## Decision log

`/decisions/` holds ADRs for non-obvious choices ("why is it like this?"). When making structural changes, check there first — see [0000](decisions/0000-decision-log-format.md) for the format. CLAUDE.md is the operational hand-off; the decision log is the "why." Don't duplicate reasoning here — reference decisions by ID.

Particularly load-bearing for future work: [0002](decisions/0002-async-lifecycle-in-store-via-shared-executor.md), [0003](decisions/0003-refs-based-in-flight-tracking.md), [0008](decisions/0008-async-state-as-lifecycle-metadata.md).

## Core thesis

`_async[opId]` is **lifecycle metadata, not a data cache.** Handlers normalize response data into the developer's domain shape via `successActions` (handler return) or `onSuccess` (action-level `AsyncOptions`). `useAsyncOperation` auto-clears its slot on unmount by default — the data the user actually cares about should live elsewhere. See [0008](decisions/0008-async-state-as-lifecycle-metadata.md).

## Architecture invariants

- **`Action` tuple union in `src/types.ts` is the source of truth.** `ActionType = Action[0]` derives from it. New variants go on `Action`; never edit `ActionType` directly.
- **`core/` depends on `types/` and `utils/`, never the reverse.** `core/fsm.ts` uses `import type` from `../types`. `types.ts` re-exports the class with `export { ... } from './core/fsm'` for back-compat — the runtime cycle is one-directional.
- **Async in-flight checks use refs, not store state.** State updates batch within a React tick; three dispatches in the same `act()` would all read stale state. `asyncExecutor.ts` checks `refs.controllers.has(operationId)` — don't replace with a state read.
- **Adapter `getState()` must return a stable reference between dispatches.** Required by `useSyncExternalStore` (otherwise infinite re-render loop). `ZustandAdapter` caches its spread result against the inner Zustand reference. Don't add fresh-spread getState patterns.
- **`cancel` strategy drops the queued backlog** for that opId. Intentional.
- **Machine state lives at `state[machineName].mode`.** Read it via `StateMachineValidator.getMode`, which falls back to the definition's `initialState` when state has no mode. Every successful mode change goes through `commitMode` in `executeActions.ts` (clears the error, bumps the visit epoch). Machine timers go through `scheduleInVisit`, never raw `setTimeout`. See [0025](decisions/0025-machine-timers-and-initial-mode.md).
- **Provider inputs go through `useShallowStable`.** `StoreProvider` and `useLocalActions` keep their `stateMachines`, `asyncHandlers` and `bindings` (and bound-handler params) stable while they're shallow-equal, so inline props don't rebuild the dispatch chain every render. New inputs that feed a memo should do the same (ADR 0021 amendment).
- **Packages are native ESM only.** Relative imports end in `.js` (`from './types.js'`), which `NodeNext` enforces at build time. Export entries use the `default` condition (not `import`, which CommonJS tools can't resolve); don't add a `require` condition or a CJS build, and read named exports of CommonJS-only peers through a namespace import (see the Redux adapter). `pnpm check:esm` loads every dist in plain Node; `pnpm lint:packages` runs publint and attw on the tarballs; `pnpm smoke` installs them into the consumers in `smoke/`. See [0028](decisions/0028-esm-only-packages.md).
- **Adapters share one sync-action reducer.** `src/store/applyAction.ts` is the single source of truth for `action/save`, `action/merge`, etc. Adapters call it from their `dispatch` and commit the result via their native mechanism. Adding a new sync action means updating `applyAction` once and the `useLocalActions` dispatch switch — adapters absorb it for free. See [0015](decisions/0015-shared-applyAction-pure-reducer.md).

## Conventions

- **Logger, never raw `console.*`** in `src/`. Use `createComponentLogger(name)` from `src/utils/logger.ts`. Default level is `WARN`. `debug` for normal flow, `warn` for misuse / recoverable, `error` for hard failures. No emojis in messages.
- **Tests** live alongside source as `*.test.{ts,tsx}` and run with vitest + RTL. `vi.useFakeTimers()` for debounce. Wrap state-changing dispatches in `act(...)` (sync) or `await act(async () => {...})` (with awaits). The `deferredHandler()` helper at the top of `useLocalActions.test.ts` and `StoreProvider.test.tsx` is the standard pattern for async-handler tests.
- **Comments** explain WHY, not WHAT. Match the surrounding terseness.
- **`_async: {}`** in initial state is documented practice for Redux/Zustand stores (required for them to pre-allocate the slice). SimpleStore creates it lazily.

## What's currently in place

- 44 tests across 3 files: `src/hooks/useLocalActions.test.ts`, `src/store/StoreProvider.test.tsx`, `src/store/adapters/adapters.test.tsx` (parametrized over all three adapters via `useStore`).
- Logger gating done throughout `src/`; no raw `console.*` outside `utils/logger.ts`.
- The `useGlobalState` hook (old API) was removed. Anything importing it is stale.
- `*.deprecated.{ts,tsx}` files have been deleted; if you see references in old commits, they're gone.

## Global hooks and local getters

Global reads are hooks (`useStateMachine`, `useBoundActions`, `useAsyncOperation`); the local equivalents are functions on the `useLocalActions` return (`getMachine`, `getBoundActions`, `getAsyncOp`), since that hook already re-renders on every change. Machine views of both kinds come from one function, `machineView` in `src/core/machineView.ts`; change the shape there, not in the hooks.

## When asked to do an example pass

The four examples in `examples/` use `file:../../` to reference the library. After lib changes, the example's `node_modules/input-actions` is a symlink to the repo root, so `npm run build` in the lib is sufficient for examples to see new code. Example dev servers default to specific ports: basic-form 3000, chat-cart 3001, global-state and redux pick whatever's free.

Type-strict mode is on for examples — `noUnusedLocals`, `noUnusedParameters`, `noImplicitAny`. Callbacks need explicit types. The `npm run build` script gates on `tsc && vite build`; type errors in example code will block the production build but not the dev server.
