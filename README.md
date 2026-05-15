# input-actions monorepo

Stateless, data-driven state management for React. Every state change is a tuple, not a callback.

## Why it exists

If you've read either of these articles and wondered what a TypeScript-React take looks like, this is it:

- Abhinav Omprakash, [*What makes frontend development tricky*](https://www.abhinavomprakash.com/posts/what-makes-frontend-development-tricky/) — the failure modes that motivated the design.
- Christian Johansen, [*Stateless, data-driven UIs*](https://cjohansen.no/stateless-data-driven-uis/) — the approach this library implements.

Components are visual building blocks that take data and render. State lives in one place. Every state change is a tuple a small executor interprets. UI props are pure derivations from state. Five adapters (Simple, Redux, Zustand, Jotai, thi.ng, MobX), async with concurrency strategies, and built-in state machines — all expressing the same underlying model.

See [ADR 0020](decisions/0020-design-philosophy-stateless-data-driven-uis.md) for the full design rationale. The [`examples/date-form/`](examples/date-form/) example rebuilds the validation form from both articles using `input-actions` — the closest mirror of Christian's solution, in TypeScript-React.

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
│   ├── mobx/                 ← @input-actions/{core,mobx} — autorun/reaction outside React
│   ├── date-form/            ← Johansen/Omprakash article example — pure prepareUIData + actions-as-data
│   ├── bindings/             ← inline vs. `defineBindings` side-by-side over one shared store
│   ├── chat/                 ← comprehensive: FSM + all 5 async strategies + machine-rooted bindings + local/global mix on RTK
│   ├── checkout/             ← global state chart driving a six-step checkout wizard on RTK
│   └── RWA/                  ← Cypress Real World App subset on RTK: auth FSM, multi-step new-tx FSM, paged feed, optimistic likes
├── docs/                     ← documentation site (Astro Starlight)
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
