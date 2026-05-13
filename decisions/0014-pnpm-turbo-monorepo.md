---
id: 0014
title: pnpm + turbo monorepo with lib in packages/
status: accepted
date: 2026-05-13
supersedes: []
superseded_by: null
tags: [tooling, monorepo, structure]
---

## Context

Before this change the layout was: library at the repo root, each example a sibling directory under `examples/` with its own `package.json` and own `node_modules/`, linking to the library via `"input-actions": "file:../../"`. Multiple problems:

- Each example installed its own React, types, vite, etc. — gigabytes of duplicate `node_modules`.
- No way to run a single command that built lib + examples in order.
- The roadmap calls for splitting the library into scoped packages (`@input-actions/core`, `/redux`, `/zustand`, `/machines`) — no natural home for them.
- A documentation site would have the same isolation problem.

## Decision

Convert the repo into a **pnpm workspace** with **turbo** as the build orchestrator. The library moves into `packages/input-actions/`. Root is a private workspace stub. Examples consume the library via `"workspace:*"`. Docs gets a placeholder workspace.

```
/
├── packages/input-actions/   ← was the repo root
├── examples/{...}/           ← workspace packages
├── docs/                     ← workspace stub
├── decisions/                ← stays at root
├── CLAUDE.md                 ← stays at root
└── turbo.json + pnpm-workspace.yaml + package.json
```

## Rationale

- **pnpm over npm**: stricter dependency resolution (catches "you didn't list this dep" bugs), genuinely shared `node_modules/` via content-addressable store, native `workspace:*` protocol for inter-package linking.
- **turbo over Lerna/Nx/Bun**: task pipeline with `dependsOn: ["^build"]` is exactly what we need (examples wait for the lib build). Caching is built-in and zero-config — re-runs are near-instant. The local-only mode is enough; we skip remote caching for now.
- **Library in `packages/input-actions/`**: standard monorepo layout (TanStack, Radix, Astro). The library's npm name is unchanged (`input-actions`); only its directory moved.
- **`"workspace:*"` for example deps**: pnpm symlinks the lib into each example's `node_modules/`. No file-protocol dance, no stale-symlink confusion when the lib rebuilds.
- **Docs as a placeholder workspace**: reserving the slot now keeps the layout stable. The framework pick (Vitepress / Astro Starlight / Docusaurus) is deferred until we actually write content.
- **`decisions/` and `CLAUDE.md` stay at root**: they describe the whole project, including this restructure. Moving them into the lib package would imply they're library-internal, which they aren't.

## Rejected alternatives

- **Library stays at root, examples become workspaces (Option A).** Smaller migration, but "workspace root is also a publishable package" is non-standard and some tooling trips on it. The scoped-packages roadmap would force a reorganize anyway.
- **Stay on npm.** Works for workspaces, but loses pnpm's stricter resolution (which catches real bugs) and the symlinked-store space savings. The migration to pnpm is one-time pain.
- **Lerna or Nx instead of turbo.** Both heavier than needed. Lerna's old workflow features (versioning, publishing) are now in pnpm or Changesets. Nx is excellent but overkill for a single lib + a few examples + docs.
- **Remote turbo caching now.** Skip until CI gets slow. Local caching alone makes development reruns near-instant.

## Consequences

- New top-level files: `package.json` (workspace root), `pnpm-workspace.yaml`, `turbo.json`. New top-level dir: `docs/` (placeholder).
- Examples' `package.json` switched `"input-actions": "file:../../"` → `"input-actions": "workspace:*"`. Their per-example `node_modules/` and `package-lock.json` are gone — pnpm hoists into a single root `node_modules/.pnpm/`.
- The library's `prepare` script (`clean && build`) was removed — turbo orchestrates builds now, and `prepare` would re-build the lib on every `pnpm install`.
- `vite@^6` added to the library's devDeps. vitest 4 requires Vite 6, but the examples are pinned to Vite 5; with pnpm's strict resolution, vitest needed to resolve its own copy of Vite via the lib's deps. Examples keep their Vite 5.
- Test count unchanged (60). All examples build cleanly via `pnpm turbo run build`. Per-example dev servers (`pnpm --filter <name> dev`) work as before.
- `package-lock.json` deleted. New lockfile: `pnpm-lock.yaml` (at the root only).
- `esbuild` postinstall scripts allowlisted in `pnpm-workspace.yaml` — pnpm 11 defaults to refusing arbitrary postinstall scripts; esbuild needs its install.js to fetch its native binary, so it's allowed explicitly.
- README split: root `README.md` is monorepo-level; library README stays at `packages/input-actions/README.md` and is what npm publishes.
- Pre-existing `noImplicitAny` warts in `examples/global-state/src/components/{ShoppingCart,TodoList}.tsx` had to be fixed (callbacks given explicit `CartItem`/`Todo` types) so `pnpm turbo run build` succeeds end-to-end. Previously these were silent under bare-Vite builds; turbo now gates the full pipeline on the typecheck.

## Migration check

After the switch, all four examples build via `pnpm turbo run build`, the library's 60 tests pass via `pnpm turbo run test`, and dev servers serve in ~100ms. Roadmap item #4 ("scoped packages") is now an in-place expansion: drop new packages into `packages/` next to `input-actions/`.
