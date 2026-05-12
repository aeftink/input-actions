---
id: 0009
title: ActionType derived from Action[0]
status: accepted
date: 2026-05-12
supersedes: []
superseded_by: null
tags: [types, api]
---

## Context

`ActionType` was originally a hand-maintained literal union of every action-type string. When machine actions were later added to the `Action` tuple union, the `machine/*` variants weren't propagated to `ActionType` — they silently drifted. Nothing caught it because nothing in the codebase consumed `ActionType` (it was a public-API export but unreferenced internally). Two competing definitions of "valid action type" living in the same file is the maintenance hazard the library was carrying.

## Decision

`ActionType` is now `Action[0]` — derived from the tuple union. Adding a variant to `Action` automatically extends `ActionType`. No more manual sync.

## Rationale

- **Single source of truth.** The `Action` tuple union is the canonical list of action shapes. The discriminator should derive from it, not parallel it.
- **Future-proof.** Direct evidence that the parallel definition drifts in practice (the machine-action gap). The derived form makes that impossible.
- **One-liner.** Replacement is `export type ActionType = Action[0];`. No new concepts.

## Rejected alternatives

- **Drop `ActionType` entirely** — it's redundant with `Action[0]`. Removing is technically breaking for external consumers who type-annotate against `ActionType`, though we have no evidence any do. The derived alias preserves the export at near-zero cost.
- **Keep as a literal union, fix the gap manually** — addresses the immediate drift but reintroduces the maintenance hazard. The next time someone adds an action variant, the cycle repeats. We have direct evidence of this happening.

## Consequences

- `import { ActionType } from 'input-actions'` continues to work.
- TypeScript users wanting the discriminator can use `ActionType` or `Action[0]` interchangeably.
- This is the structural template for keeping derived public types in sync — apply the same pattern if more discriminators get added later.
