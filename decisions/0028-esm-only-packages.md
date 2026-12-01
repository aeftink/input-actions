---
id: 0028
title: Packages ship as native ESM only
status: accepted
date: 2026-11-30
supersedes: []
superseded_by: null
tags: [packaging, build, tooling]
---

## Context

Getting ready for npm turned up that the packages only worked behind a bundler. `tsc` emitted ES module syntax with extensionless relative imports (`export * from './types'`), and the packages had no `"type"` field and no `exports` map. Vite, Next, webpack and Vitest's inlining all filled in the gaps, so every example and the one downstream app (Next 16 plus Vitest) worked. Plain Node couldn't load any of it: `import` failed on `Cannot find module '…/dist/types'`, and so did `require`.

So the code was already ESM in practice. Every consumer read it as ESM, because a bundler picks a file's format from its syntax. It had never been valid CommonJS.

## Decision

Every publishable package is **native ESM only**:

- `"type": "module"` and an `exports` map with `types` and `import` conditions. There is no `require` condition. `main` and `types` stay for tools that still read them.
- TypeScript builds with `module` and `moduleResolution` set to `NodeNext`. That makes relative imports in source carry `.js` (`from './types.js'`), and `tsc` refuses an import without one.
- The build stays per-file `tsc`, so the `'use client'` directives survive.
- Test, type-test and benchmark files are excluded from the build.
- `engines.node` is `>=20`.
- `scripts/check-esm.mjs` loads every package's built entry point in plain Node, and CI runs it on Node 20 and 24.

CommonJS peers are read in a way that works natively. RTK 1.9 is CommonJS, so Node can't see its named exports from an ES module. The Redux adapter reads them through the namespace and falls back to `default`.

## Rationale

- **Nothing loses anything.** No consumer ever loaded the packages as CommonJS, because they couldn't. Going ESM-only breaks no one, and makes the format every consumer already used valid outside a bundler.
- **One format avoids the dual-package hazard.** Core keeps singletons at module level: the React context, the logger config and the timers clock store. With both an ESM and a CJS build, an app can load both copies, and hooks then can't find a provider that's mounted. With one format there's one copy.
- **Peers are already there.** React 18 and 19 apps run on bundlers or Node 20+, and both handle ESM. `@thi.ng/atom` is ESM only anyway.
- **Smaller build.** It's plain `tsc` with no bundler and no `.d.cts` types to keep in step.

## Rejected alternatives

- **Dual ESM and CJS.** This was chosen first, then reversed once it was clear nothing used CommonJS. It needs the `globalThis` singleton fix, two type outputs, and a `require(esm)` Node floor for the thi-ng adapter. That's a lot of cost for users who don't exist yet.
- **`rewriteRelativeImportExtensions` with `.ts` in source.** Equivalent output, but it needs TypeScript 5.7+ in every tool that reads the source. `.js` in source is the established convention, and tools and editors resolve it to the `.ts` file.
- **Bundling each package (tsup, Rollup).** Bundlers strip `'use client'` unless configured not to. Per-file `tsc` already gives the right output.

## Consequences

- Jest users need ESM mode or a transform for `@input-actions/*`. Vitest, Vite, Next and webpack need nothing.
- A new relative import without `.js` fails the build. A bare import of a CommonJS-only package's named exports fails `check:esm`.
- A CommonJS build can be added later as a non-breaking minor release if a real user needs it. It would bring back the singleton and `require(esm)` work above.
- The `exports` map closes off deep imports. Timers' clock test helpers move to a public `@input-actions/timers/testing` entry. `@input-actions/timers/dist/clock` shipped in 0.1.0 as a deprecated alias for the one app that imported it, and was removed in 0.1.1.
- Consumers can drop workarounds such as Next's `transpilePackages` for these packages.

## Amendment (2026-11-30): `default`, not `import`

The `exports` entries use the `default` condition rather than `import`. It's still one ES module build. The pack smoke test (`pnpm smoke`) showed what `import` cost:

- **CommonJS Jest couldn't find the packages at all.** It resolves with the `require` condition, so even a Babel transform never got a file to transform. With `default`, `babel-jest` plus `transformIgnorePatterns` works, and the docs' testing page now describes that setup.
- **`require()` from Node failed** with "not exported". With `default`, Node 20.19+ and 22.12+ load the packages through `require(esm)`, because none of them use top-level `await`. There's still only one copy of each module, so the dual-package hazard doesn't come back.

There's still no `require` condition and no CommonJS build. `check:esm` fails if one appears.

Jest's ESM mode (`--experimental-vm-modules`) works on Node 22 but not Node 24. There it fails with `module is already linked` on any package whose index re-exports modules that share an import, which was reproduced with a four-file package unrelated to this library. The smoke job runs that consumer on Node 22.

