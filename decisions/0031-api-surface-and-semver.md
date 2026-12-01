---
id: 0031
title: Track the public API in checked-in reports; semver and deprecation policy
status: accepted
date: 2026-12-01
supersedes: []
superseded_by: null
tags: [api, release, tooling, ci]
---

## Context

The packages are on npm, so every export is something people can depend on. Before this, nothing showed a change to the public surface in review. A new export, a widened signature or a dropped type looked like any other diff line in `src/`. M1's gate is that every export is intentional and documented, and that needs a list of what the exports are.

## Decision

**API reports.** `scripts/api-report.mjs` runs api-extractor on the built `.d.ts` of every `exports` entry of every published package, and writes one report per entry to `api/`, for example `core.api.md` and `core-adapter.api.md`. The reports are committed.
- `pnpm api:update` rewrites them.
- `pnpm api:check` runs in CI's `packages` job and fails if any report differs from the build. An API change therefore can't merge without its report diff, and that diff is what reviewers read.
- Undocumented exports are marked `(undocumented)` in the report rather than warned about.

**Semver, while the version is 0.x.** All packages share one version (ADR 0029).
- **Minor (0.x.0):** a new export, or new behaviour, that doesn't break existing code. Deprecations also go out in a minor.
- **Patch (0.x.y):** fixes and docs, with no API report change beyond TSDoc text.
- **Breaking changes** also go in a minor before 1.0, which is the norm for 0.x. They need a changeset that says what breaks and what to do instead. The deprecation rules below mean that rarely happens without warning.

**After 1.0:** standard semver. A breaking change is a major.

**Deprecation.** Nothing is removed without first being deprecated.
- Mark the export `@deprecated` in TSDoc, saying what to use instead, and keep it working.
- Remove it no earlier than the next minor (before 1.0) or the next major (after). Deprecated exports collected before 1.0 are decided together in the pre-1.0 review.
- The report shows the deprecation, so removing it is a visible, deliberate diff.

**Experimental APIs** are tagged `@beta` with a one-line reason, such as "Experimental. App Router behaviour is still being confirmed". api-extractor recognises `@beta`; it ignores `@experimental`. A `@beta` API can change in a minor without a deprecation period, so the changeset has to say so. The report lists every `@beta` item.

## Consequences

- Release review has one artifact: `git diff v0.2.0 -- api/` shows every API change in a release.
- Missing documentation can be counted: 82 top-level exports are `(undocumented)` today, 68 of them in core. Documenting them is the rest of M1's gate.
- A stable API may knowingly reference a `@beta` one. `useBoundActions` is public, while its typed registry (`Register`, `RegisteredBindings`) is `@beta`. api-extractor's incompatible-release-tags check is turned off for that reason.
- Reports come from `dist`, so `pnpm build` must run before `api:check` or `api:update`.
