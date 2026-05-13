# Working in this repo

React state library where every state change is a data tuple (`['action/save', path, value]`) rather than a callback. Same action syntax for component-local state (`useLocalActions`) and global stores (`StoreProvider` + Simple/Redux/Zustand adapters). Includes async with concurrency control and built-in finite state machines.

This is a **pnpm + turbo monorepo**. Library lives in `packages/input-actions/`; examples and docs are workspace packages.

## Layout

```
/                                ← workspace root (private, not publishable)
├── packages/
│   └── input-actions/           ← the library (npm: input-actions)
│       └── src/
│           ├── core/
│           │   ├── executeActions.ts    Action executor; routes sync/async/machine.
│           │   ├── asyncExecutor.ts     Shared async machinery (refs-based concurrency).
│           │   ├── eventExtraction.ts   Resolves 'event/target.value' placeholders.
│           │   └── fsm.ts               StateMachineValidator class.
│           ├── hooks/useLocalActions.ts
│           ├── store/
│           │   ├── StoreProvider.tsx    Provider + useStore/useDispatch/useExecuteActions/useAsyncOperations/useAsyncOperation/useStateMachine
│           │   ├── types.ts             Store interface
│           │   ├── applyAction.ts       Pure sync-action reducer shared by every adapter
│           │   └── adapters/{Simple,Redux,Zustand,Jotai,Thing}Adapter.ts
│           ├── actions/helpers.ts       Tuple-building helpers.
│           ├── form/validation.ts       Sync field validators.
│           ├── utils/{logger,path.utils}.ts
│           ├── types.ts                 Action tuple union, AsyncOptions, FSM types.
│           └── index.ts                 Public API.
├── examples/{basic-form, global-state, redux, chat-cart, jotai, thing}/   ← workspace packages
├── docs/                        ← placeholder workspace (framework TBD)
├── decisions/                   ← ADRs (see decisions/README.md)
├── CLAUDE.md                    ← this file
├── package.json                 ← workspace root
├── pnpm-workspace.yaml
└── turbo.json
```

Examples consume the library via `"input-actions": "workspace:*"` — pnpm symlinks them to `packages/input-actions/`. Changes in the lib are picked up on the next build.

## Commands

```sh
corepack enable                  # one-time, enables pnpm via Node's bundled corepack
pnpm install                     # install all workspace deps

# From the workspace root (orchestrated by turbo):
pnpm build                       # builds lib → then examples (dependency-ordered)
pnpm test                        # vitest in the lib package
pnpm lint                        # oxlint across packages
pnpm dev                         # turbo dev (persistent, e.g. vite dev servers)

# Filter to a single package:
pnpm --filter input-actions test
pnpm --filter input-actions-chat-cart-example dev
pnpm --filter input-actions build
```

Turbo's `dependsOn: ["^build"]` for build/test means example builds wait for the lib to build first.

### Working inside a package

```sh
cd packages/input-actions
pnpm test          # same vitest run, scoped to this package
pnpm build         # tsc → dist/
pnpm clean         # rimraf dist (if files were deleted from src)
```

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
- **Machine state lives at `state[machineName].mode`.** Initial state must include the slice.
- **Adapters share one sync-action reducer.** `src/store/applyAction.ts` is the single source of truth for `action/save`, `action/merge`, etc. Adapters call it from their `dispatch` and commit the result via their native mechanism. Adding a new sync action means updating `applyAction` once and the `useLocalActions` dispatch switch — adapters absorb it for free. See [0015](decisions/0015-shared-applyAction-pure-reducer.md).

## Conventions

- **Logger, never raw `console.*`** in `src/`. Use `createComponentLogger(name)` from `src/utils/logger.ts`. Default level is `WARN`. `debug` for normal flow, `warn` for misuse / recoverable, `error` for hard failures. No emojis in messages.
- **Tests** live alongside source as `*.test.{ts,tsx}` and run with vitest + RTL. `vi.useFakeTimers()` for debounce. Wrap state-changing dispatches in `act(...)` (sync) or `await act(async () => {...})` (with awaits). The `deferredHandler()` helper at the top of `useLocalActions.test.ts` and `StoreProvider.test.tsx` is the standard pattern for async-handler tests.
- **Comments** explain WHY, not WHAT. Match the surrounding terseness.
- **`_async: {}`** in initial state is documented practice for Redux/Zustand stores (required for them to pre-allocate the slice). SimpleStore creates it lazily.

## What's currently in place

- 44 tests across 3 files: `src/hooks/useLocalActions.test.ts`, `src/store/StoreProvider.test.tsx`, `src/store/adapters/adapters.test.tsx` (parametrized over all three adapters via `useStore`).
- Logger gating done in `executeActions.ts`. Adapter init paths still have a handful of raw `console.log` calls — separate sweep if anyone cares.
- The `useGlobalState` hook (old API) was removed. Anything importing it is stale.
- `*.deprecated.{ts,tsx}` files have been deleted; if you see references in old commits, they're gone.

## Known gaps (low priority, document don't fix unless asked)

- No fine-grained subscription — `useStore()` re-renders on every store change, not just fields the component reads.
- `useStateMachine` (global) and `getMachine` (local) are not symmetric — one's a hook, one's a function on the local hook return. Both return the same shape.
- No `action/delete` action type. `path.utils.ts` has `deleteAtPath` but it's not wired through dispatch. `clear(opId)` sets to `undefined`, which leaves the key in `_async`.

## When asked to do an example pass

The four examples in `examples/` use `file:../../` to reference the library. After lib changes, the example's `node_modules/input-actions` is a symlink to the repo root, so `npm run build` in the lib is sufficient for examples to see new code. Example dev servers default to specific ports: basic-form 3000, chat-cart 3001, global-state and redux pick whatever's free.

Type-strict mode is on for examples — `noUnusedLocals`, `noUnusedParameters`, `noImplicitAny`. Callbacks need explicit types. The `npm run build` script gates on `tsc && vite build`; type errors in example code will block the production build but not the dev server.
