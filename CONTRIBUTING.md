# Contributing

A pnpm and turbo monorepo: the published packages in `packages/`, runnable apps in `examples/`, and the documentation site in `docs/`.

## Setup

```sh
corepack enable        # one-time: enables pnpm through Node's corepack
pnpm install
pnpm build             # every package, then the examples, in dependency order
pnpm test
pnpm lint
pnpm test:e2e          # Playwright against the RWA; first run: pnpm --filter input-actions-rwa-example exec playwright install chromium
```

Run one package or example:

```sh
pnpm --filter @input-actions/core test
pnpm --filter input-actions-chat-example dev
pnpm --filter @input-actions/docs dev
```

## Layout

```
packages/
  core/                @input-actions/core: hooks, executor, machines, bindings, SimpleStore
  redux/ zustand/ jotai/ thi-ng/ mobx/
                       store adapters, one package each, peer-depending on their library
  timers/              @input-actions/timers
  eslint-plugin/       @input-actions/eslint-plugin: the type-aware path rule
  integration-tests/   private: every adapter run through one shared suite
examples/              12 apps, each a workspace package on workspace:* deps
docs/                  Astro Starlight site, deployed to GitHub Pages from main
decisions/             architecture decision records
api/                   api-extractor report for every published entry point
smoke/                 consumers that install the packed tarballs
```

## Before opening a PR

- **Checks.** `pnpm build`, `pnpm test` and `pnpm lint` must pass. CI also runs `pnpm check:esm`, `pnpm lint:packages`, `pnpm smoke`, `pnpm api:check` and `pnpm size`, which checks each entry point against its size budget in `.size-limit.json` (run `pnpm build` first).
- **Public API.** If you change an export or an exported signature, run `pnpm build` then `pnpm api:update` and commit the change in `api/`. Deprecate instead of removing, and follow the policy in [ADR 0031](decisions/0031-api-surface-and-semver.md).
- **Changesets.** A PR that changes a published package adds one with `pnpm changeset`. Use `pnpm changeset --empty` if it shouldn't release.
- **Decisions.** Structural changes start by checking `decisions/`. Record a new decision there; the format is in [ADR 0000](decisions/0000-decision-log-format.md).

## Releasing

Every `@input-actions/*` package releases at one version. Merging to main opens or updates a "Version Packages" PR. Merging that PR publishes from CI through npm trusted publishing, with provenance. Don't edit versions or changelogs by hand. See [ADR 0029](decisions/0029-release-process.md).

After a publish, the release workflow regenerates the `stackblitz` branch: copies of `examples/` with `workspace:*` replaced by the version just published, which the docs' StackBlitz links open. Don't edit that branch; `scripts/stackblitz-examples.mjs` builds it.
