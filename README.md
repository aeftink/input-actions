# input-actions monorepo

Stateless, data-driven state management for React. Every state change is a tuple, not a callback.

## Library docs

The library itself lives in [`packages/input-actions/`](packages/input-actions/). See its [README](packages/input-actions/README.md) for the full API, action reference, and integration patterns.

## Layout

```
/
├── packages/
│   └── input-actions/        ← the library (npm: input-actions)
├── examples/
│   ├── basic-form/           ← useLocalActions + async validation
│   ├── chat-cart/            ← two state machines + a local form
│   ├── global-state/         ← multi-tab dashboard, all three adapters
│   ├── jotai/                ← input-actions + Jotai atomWithStorage on one store
│   ├── redux/                ← Redux Toolkit + DevTools dashboard
│   └── thing/                ← @thi.ng/atom adapter with built-in undo/redo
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

## Why a monorepo

- **Library + examples share a single `node_modules`.** No more duplicate React copies.
- **Examples consume the library via `workspace:*`.** Changes in `packages/input-actions/` are picked up immediately by examples on the next build — no file-protocol symlink dance.
- **One pipeline.** `pnpm build` builds the lib first, then every example. Turbo caches results so reruns are near-instant.
- **Forward-compatible.** The proposed scoped packages on the roadmap (`@input-actions/core`, `@input-actions/redux`, `@input-actions/zustand`, `@input-actions/machines`) drop into `packages/` alongside the existing lib.

## License

MIT
