---
id: 0029
title: Lockstep releases with Changesets, published from CI by trusted publishing
status: accepted
date: 2026-11-30
supersedes: []
superseded_by: null
tags: [packaging, release, tooling, ci]
---

## Context

The eight `@input-actions/*` packages are about to go to npm. Every adapter peers on core with `workspace:^`, which publishes as a caret range on core's version. Before 1.0 a caret only covers one minor (`^0.1.0` is `>=0.1.0 <0.2.0`), so an adapter and core on different minors don't install together. The release process has to keep them in step, write changelogs, and publish without a long-lived npm token in the repo.

## Decision

- **Changesets, with every public package in one `fixed` group** (`.changeset/config.json`). Each release moves all eight to the same version, so the version alone says which adapter goes with which core. The private integration-test package isn't versioned.
- **A PR that changes a published package adds a changeset** (`pnpm changeset`). Changelogs come from `@changesets/changelog-github` and link the PR and author.
- **`.github/workflows/release.yml` runs on every push to main.** It's split into jobs so each gets only the permissions it needs:
  - `select-mode` reads the repo state.
  - `version` runs when changesets are pending. It opens or updates a "Version Packages" PR and can push to that branch, but it can't publish.
  - `pack` runs once that PR is merged. It builds and packs, then runs the same tarball checks as CI (`check:esm`, `lint:packages`, `smoke`). It has read-only access.
  - `publish` publishes exactly the tarballs `pack` produced, then tags the release and creates GitHub releases. It's the only job with `id-token: write`, it runs no install scripts, and it runs in the `npm` environment, so publishes can require approval.
- **npm trusted publishing (OIDC), with provenance.** No npm secret is needed once each package's trusted publisher is configured.
- **First release bootstrap.** If npm requires a package to exist before a trusted publisher can be configured, the first publish uses a short-lived granular `NPM_TOKEN` secret instead. pnpm falls back to it when OIDC isn't set up. Provenance is still attached, through `PNPM_CONFIG_PROVENANCE` (pnpm 11 ignores `NPM_CONFIG_*`). After that release, configure trusted publishing for each package and delete the secret.
  - *Done 2026-12-01, after 0.2.0.* All eight packages trust `aeftink/input-actions`, workflow `release.yml`, environment `npm`, with "Allow npm publish" on (the default allows only `npm stage publish`, and Changesets publishes directly). The `NPM_TOKEN` secret is deleted. The bootstrap step stays in the workflow, skipped while the secret is absent, for a future new package that has to exist on npm before it can be trusted.

## Rationale

- **Lockstep matches the peer ranges.** With independent versions, a core minor would push adapters out of range. Changesets would then bump each adapter's major, or users would have to work out which versions match. With one version there's nothing to work out. Checked with a trial run: a minor changeset on core at 0.1.0 moves every package to 0.2.0, with no major escalation.
- **The Version PR is the release gate.** Nothing publishes until a person merges it, and its diff shows every version and changelog entry that will go out.
- **Publish the tarballs that were checked.** `changeset pack` writes the tarballs and a publish plan, and `publish` uploads those files instead of repacking. publint, attw and the smoke consumers check the bytes that ship.
- **Trusted publishing over tokens.** npm tokens expire and need rotating, 2FA-bypass tokens are being phased out, and a leaked token can publish anything. An OIDC token is scoped to this repo, workflow and environment, and lasts only for the job.

## Rejected alternatives

- **Independent versions per package.** Each package's version would say more about what changed in it. But users would have to match versions across peers, and every core minor would ripple majors through the adapters before 1.0.
- **`linked` instead of `fixed`.** `linked` only aligns packages that are released anyway, so an untouched adapter would stay on an old version whose peer range excludes the new core.
- **The all-in-one `changesets/action`.** It's simpler, but one job then holds both PR-write and publish permissions. Changesets' own guide recommends the split for trusted publishing.

## Consequences

- PRs that touch a published package need a changeset. One that shouldn't release anything can add `pnpm changeset --empty`.
- PRs opened by `GITHUB_TOKEN` don't trigger other workflows, so CI doesn't run on the Version PR. Its diff is only versions and changelogs, and CI runs on main after the merge. The `pack` job also runs the tarball checks itself before anything is published.
- One-time repo setup: allow GitHub Actions to create pull requests (Settings → Actions → General), create the `npm` environment (optionally with required reviewers), and claim the `@input-actions` scope on npm.
- Every release creates eight git tags and eight GitHub releases, one per package.
