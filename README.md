# input-actions monorepo

Stateless, data-driven state management for React. Every state change is a tuple, not a callback.

## Library docs

The core library lives in [`packages/core/`](packages/core/) (npm: `@input-actions/core`). See its [README](packages/core/README.md) for the full API, action reference, and integration patterns. Each adapter is its own package alongside.

## Layout

```
/
├── packages/
│   ├── core/                 ← @input-actions/core — hooks, executor, machines, SimpleStore
│   ├── redux/                ← @input-actions/redux  — peerDep @reduxjs/toolkit
│   ├── zustand/              ← @input-actions/zustand — peerDep zustand
│   ├── jotai/                ← @input-actions/jotai   — peerDep jotai
│   ├── thi-ng/               ← @input-actions/thi-ng  — peerDep @thi.ng/atom (built-in undo/redo)
│   ├── mobx/                 ← @input-actions/mobx    — peerDep mobx (autorun/reaction outside React)
│   └── integration-tests/    ← @input-actions/integration-tests (private; cross-adapter parametrized tests)
├── examples/
│   ├── basic-form/           ← @input-actions/core + useLocalActions
│   ├── chat-cart/            ← @input-actions/core, two state machines + a local form
│   ├── global-state/         ← @input-actions/{core,redux,zustand} — multi-backend dashboard
│   ├── jotai/                ← @input-actions/{core,jotai} + Jotai atomWithStorage on a shared store
│   ├── redux/                ← @input-actions/{core,redux} — DevTools dashboard
│   ├── thing/                ← @input-actions/{core,thi-ng} — built-in undo/redo
│   └── mobx/                 ← @input-actions/{core,mobx} — autorun/reaction outside React
├── docs/                     ← documentation site (framework TBD)
├── decisions/                ← ADRs (see decisions/README.md)
├── CLAUDE.md                 ← operational hand-off for AI sessions
└── turbo.json                ← monorepo build pipeline
```

## Quick start

```sh
corepack enable                    # one-time, enables pnpm via Node's bundled corepack
pnpm install                       # installs everything in the workspace
pnpm build                         # turbo: builds the lib, then examples
pnpm test                          # turbo: runs the lib's vitest suite
pnpm lint                          # turbo: oxlint across packages
```

Run a single example's dev server:

```sh
pnpm --filter input-actions-chat-cart-example dev
```

## Why a monorepo with scoped packages

- **One `node_modules` for the whole workspace.** No duplicate React copies, no duplicated tooling.
- **Each adapter is its own publishable package.** Users install only what they need — `@input-actions/core` is required; adapters are à la carte.
- **`workspace:*` deps everywhere internally.** Changes in core or any adapter are picked up immediately by dependents on the next `pnpm build`. Turbo runs builds in dependency order.
- **No versioning ceremony until publish.** All packages stay at `0.0.0` pre-publish. Changesets can be introduced later when first publish becomes a real concern.

## Library docs (per package)

- [`@input-actions/core`](packages/core/README.md) — full library docs, action reference, hooks
- [`@input-actions/redux`](packages/redux/README.md)
- [`@input-actions/zustand`](packages/zustand/README.md)
- [`@input-actions/jotai`](packages/jotai/README.md)
- [`@input-actions/thi-ng`](packages/thi-ng/README.md)
- [`@input-actions/mobx`](packages/mobx/README.md)

## License

MIT
