---
id: 0010
title: StateMachineValidator lives in core/fsm.ts, not types.ts
status: accepted
date: 2026-05-12
supersedes: []
superseded_by: null
tags: [structure, types]
---

## Context

`StateMachineValidator` — a class with constructor, mutable Map, and ~100 lines of runtime logic — was defined inside `src/types.ts`. Runtime code in a types-named file is a structural smell that confused readers and contradicted the convention used elsewhere in the codebase (logic in `core/`, declarations in `types.ts`). A leftover commented import in `StoreProvider.tsx` (`// import { StateMachineValidator, StateMachineDefinition } from "./fsm";`) hinted the move was intended but never completed.

## Decision

Move the `StateMachineValidator` class to `src/core/fsm.ts`. `src/types.ts` re-exports it via `export { StateMachineValidator } from './core/fsm'` so consumers importing from `'../types'` or `'input-actions'` see no change.

## Rationale

- **Layering convention.** `core/` holds runtime; `types/` holds declarations. Putting runtime in `types.ts` violates that for no reason.
- **Imports clarify dependencies.** `core/fsm.ts` uses `import type` from `../types` — strictly one-way, no runtime cycle. The re-export is type-only at consumption.
- **No call-site changes.** `useLocalActions.ts` and `StoreProvider.tsx` both import `StateMachineValidator` from `'../types'`. They continue to work via the re-export.
- **Followed the breadcrumb.** The commented-out `from "./fsm"` import was the author's note-to-self that this should move. Finishing the move clears the breadcrumb.

## Rejected alternatives

- **Leave it in `types.ts`** — works fine at runtime, breaks the structural convention. Worth fixing while we're cleaning up.
- **Move and remove from public API** — re-export through `types.ts` keeps the import path stable for consumers. Removing the re-export would force every consumer to update their import path; no value gained.
- **Move and rename the class** — purely cosmetic; the name is fine. Out of scope.

## Consequences

- `src/types.ts` is now actually type declarations only.
- `MachineExecutionContext.fsmValidator` field uses `import type { StateMachineValidator } from './core/fsm'` to reference the class as a type without creating a runtime import dependency.
- Tests untouched; 44/44 pass before and after.
- Sets the template for future extractions — if more runtime crept into `types.ts`, the same pattern (move to `core/<feature>.ts`, re-export via `types.ts`) applies.
