---
id: 0001
title: Tooling refresh — TS ES2022, vitest, oxlint
status: accepted
date: 2026-05-09
supersedes: []
superseded_by: null
tags: [tooling, build, tests]
---

## Context

The project shipped with stale defaults: `tsconfig.target: ES5`, jest + ts-jest, and eslint installed but no config file. Build-time perf was fine but the toolchain was carrying weight that's no longer relevant for a library targeting React 16.8+ (where bundlers downcompile anyway).

## Decision

Bump `tsconfig.target` to `ES2022` with modernized `lib` and three new safety flags. Replace jest+ts-jest with vitest. Replace eslint with oxlint as the linter. Keep `moduleResolution: "Node"` to avoid `.js`-extension import migration.

## Rationale

- **ES2022 target** — modern, broadly supported, removes downlevel transforms. Bundlers handle older targets in consumer apps.
- **Vitest** — same conceptual model as jest, dramatically faster, native ESM, integrates with Vite (which the examples already use). `passWithNoTests: true` lets the test script exit clean before tests exist.
- **Oxlint** — Rust-based, finishes lint passes in milliseconds on this codebase. No eslint config to preserve (none existed), so the swap is clean.
- **Three TS safety flags**: `noFallthroughCasesInSwitch`, `noImplicitOverride`, `useDefineForClassFields`. All catch real bug shapes for trivial cost.
- **Kept `moduleResolution: "Node"`** rather than `"Bundler"` — would have forced adding `.js` extensions to all internal imports.

## Rejected alternatives

- **Keep jest** — works, but slower and the ts-jest layer adds setup friction. No reason to pay it.
- **Add eslint config from scratch** — would be the path if we needed plugin ecosystem (e.g., a specific rule from `eslint-plugin-react-hooks`). Oxlint's defaults cover the rules we'd write.
- **`moduleResolution: "Bundler"`** — cleaner story long-term but requires `.js` extensions on every relative import. Defer until packaging warrants it.

## Consequences

- `npm test`, `npm run lint` are now ~10× faster.
- `@types/node` had to be added explicitly — was being transitively pulled in by `@types/jest`. One reference in `ReduxAdapter.ts` (`process.env.NODE_ENV`) requires it.
- Coverage config (`reporter: ['text', 'lcov', 'html']`) ported from jest into `vitest.config.ts`.
- 6 pre-existing oxlint warnings (regex escapes in `form/validation.ts`, an unused destructure binding in `path.utils.ts`) — left as-is, not blocking.
