# Changesets

Add one with `pnpm changeset` in any PR that changes a published package, and describe the change for the changelog. Every `@input-actions/*` package is released at the same version, so pick the bump for the release as a whole (patch, minor or major).

Merging to main opens or updates a "Version Packages" PR. Merging that PR publishes to npm. See [ADR 0029](../decisions/0029-release-process.md).
