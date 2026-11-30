---
id: 0018
title: Scoped packages — @input-actions/<name>
status: accepted
date: 2026-05-14
supersedes: []
superseded_by: null
tags: [packaging, structure, monorepo]
---

## Context

The library was a single package, `input-actions`, with adapters as optional peer deps loaded dynamically. The roadmap (#4) had always called for scoping. Pre-publish, this restructure is free — no users to migrate, no deprecation cycles needed. Post-publish, the same change would require parallel publish, migration guides, and deprecation periods. The cost of doing it later is strictly higher than doing it now.

The monorepo + pnpm + turbo setup that landed in [0014](0014-pnpm-turbo-monorepo.md) made this trivial: each adapter was already its own file with clear deps on core (`applyAction`, `Store<T>`, `Action`). Splitting into multiple `package.json` boundaries was mostly moving files.

## Decision

Split the library into scoped packages under the `@input-actions` npm org:

```
packages/
├── core/                ← @input-actions/core           — executor, hooks, SimpleStore, machines
├── redux/               ← @input-actions/redux          — peerDep @reduxjs/toolkit
├── zustand/             ← @input-actions/zustand        — peerDep zustand
├── jotai/               ← @input-actions/jotai          — peerDep jotai
├── thi-ng/              ← @input-actions/thi-ng         — peerDep @thi.ng/atom
└── integration-tests/   ← @input-actions/integration-tests (private; cross-adapter test suite)
```

Each adapter package declares `@input-actions/core` as a peer dependency (workspace-resolved in dev). Adapter peer deps for the underlying state library (`@reduxjs/toolkit`, `zustand`, `jotai`, `@thi.ng/atom`) are now **non-optional** — installing the scoped adapter package means you want that backing store.

Defer changesets and publishing until the lib is ready to ship.

## Rationale

- **Versioning independence post-publish.** Users can pin `@input-actions/redux@2.x` while staying on `@input-actions/core@1.x` when compatibility allows. The single-package shape made this impossible.
- **Bundle clarity.** Users who don't install `@input-actions/jotai` literally don't have Jotai-adapter code in their `node_modules`. Today's optional-peer + dynamic-import pattern is approximately equivalent after tree-shaking, but the structural elimination is no longer bundler-dependent.
- **Discoverability.** `@input-actions/redux` on npm is a clearer search target than "there's a Redux adapter inside `input-actions`."
- **Adapter peer deps become honest.** Pre-split, an optional peer with a runtime dynamic-import dance. Post-split, the underlying library is a real (non-optional) peer of the adapter package. Cleaner contract.
- **Future-proofing for ecosystem contributions.** Someone wanting to maintain `@input-actions/recoil` or `@input-actions/valtio` has a natural home; no need to fork the core repo or be invited in.
- **Pre-publish freedom.** Restructuring now is breaking-change-free. Doing it later requires deprecation cycles.
- **The monorepo handles the cost.** Concerns about cross-package coordination ([initial doubts in earlier evaluation]) are largely absorbed by `workspace:*`, turbo's dependency-ordered builds, and pnpm's hoisted store. The "5 packages to maintain" framing didn't hold up under scrutiny.

## Rejected alternatives

- **Stay single-package.** Optional-peerDep + dynamic-import gets you close on bundle size and was simpler. But it loses versioning independence forever, and the structural change is permanently more expensive to do later.
- **Adapter-per-package but keep an umbrella `input-actions`.** The umbrella re-exports everything for users who want one install. Doubles the publishing surface for marginal ergonomic gain. Pattern not used (RTK is single-package; @tanstack/react-query has both `@tanstack/react-query` and `@tanstack/query-core` and that hasn't aged well). Skip.
- **Adopt changesets immediately.** Adds per-PR ceremony before there's any release pressure. Decided: scope now, add changesets at first-publish time. See "Pre-publish workflow" in the README.
- **Keep adapter integration tests inside core's test suite.** Tried; caused a turbo dependency cycle (core devDeps on adapter packages, adapters peerDep on core). Moved to a dedicated `@input-actions/integration-tests` private workspace package. Clean separation: core's tests cover core's surface; cross-adapter parity assertions live in their own package.

## Consequences

### Repository structure

- `packages/input-actions/` → `packages/core/`. Adapter sources moved from `packages/core/src/store/adapters/<Name>Adapter.ts` to `packages/<name>/src/index.ts`. Only `SimpleAdapter` remains in core (zero peer deps, "works out of the box" default).
- The parametrized integration test (`adapters.test.tsx`) moved to `packages/integration-tests/src/adapters.test.tsx` — a private workspace package that devDeps on core + every adapter.
- Each adapter package imports its dependencies (`applyAction`, `Store`, `Action`, `createStoreLogger`) from `@input-actions/core` via its peerDep.
- Test counts redistributed: 45 in core (was 74), 29 in integration-tests (the parametrized adapter rows + Thing-specific history tests). Total still 74.

### User-facing API changes

- Import paths change. `import { useStore } from 'input-actions'` → `import { useStore } from '@input-actions/core'`. Adapter factories move: `import { createReduxStore } from '@input-actions/redux'` etc. Breaking, but no users exist yet.
- `SimpleStore` stays in core (`createSimpleStore` from `@input-actions/core`).
- Per-adapter optional peerDep metadata removed from core's `package.json`. Each adapter package owns its own peerDep declarations.

### Pre-publish workflow

- All packages stay at `version: "0.0.0"`. Internal deps use `workspace:*`. No `.changeset/` directory. No release CI.
- Development is unchanged: edit any file in any package, `pnpm turbo run build test` verifies the workspace, push.
- When ready to publish: pick initial version, set in every `package.json`, add `publishConfig.access: "public"` (already set in scaffolded files), `pnpm publish --recursive --access public`.
- Changesets can be introduced later as the post-publish discipline if PR volume warrants it; the decision to skip them now is reversible.

### Turbo / build orchestration

- Turbo's `dependsOn: ["^build"]` now follows the chain: core → adapter packages → examples. Adapter builds wait for core; examples wait for whichever adapter packages they consume.
- Build task count grew from 8 to 12 (5 packages + 6 examples + 1 docs stub). Cache hits keep reruns near-instant.
- Test count: 2 packages run vitest (core, integration-tests). Combined test count unchanged: 74.

### Examples

- Every example updated. Single-adapter examples (basic-form, chat-cart) need only `@input-actions/core`. Adapter-using examples (redux, jotai, thing) install core + the relevant adapter. The global-state example installs core + redux + zustand (it uses all three backends).

### What was left for later

- npm org creation, first publish, changesets adoption. The scoping itself is decoupled from these.
- Per-adapter README files (`packages/redux/README.md`, etc.) are not yet written. Each adapter currently has its `package.json` set up but no individual documentation. Will be added before publishing.
- The lib's `package.json` `repository.directory` field points at each scoped package's subdirectory — set up for publishing but currently unused.

## Amendment (2026-11-30): peer ranges for publishing

Adapters peer on core with `workspace:^`, not `workspace:*`. pnpm rewrites `workspace:*` to the exact version on publish, which would force an exact core version on users. `workspace:^` publishes as a caret range. Under 1.0 a caret allows only patch releases within the same minor (`^0.1.0` is `>=0.1.0 <0.2.0`), which matches lockstep versioning. Examples and dev dependencies keep `workspace:*`.

Core's React peer is `^18.0.0 || ^19.0.0`, the same as timers. The old `>=16.8.0` was never tested. With React 18 as the floor, core imports `use-sync-external-store/with-selector` rather than the `shim/` entry, because React 18 has `useSyncExternalStore` built in.
