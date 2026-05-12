---
id: 0007
title: Layer 1 hook tests now, defer Playwright/browser tests
status: accepted
date: 2026-05-09
supersedes: []
superseded_by: null
tags: [testing, strategy]
---

## Context

After the async refactor, the question "does the basic-form example still work?" couldn't be answered without manual browser clicks. The library had no tests at all — jest was configured but zero test files existed. Adding any test infrastructure was overdue; the question was where to invest.

Two natural layers were considered:
1. Hook-level unit tests with vitest + React Testing Library against jsdom.
2. End-to-end browser tests with Playwright against the running Vite dev servers.

## Decision

Ship Layer 1 (vitest + RTL hook tests against the library directly). Defer Layer 2 (Playwright against the examples) until there's specific need.

## Rationale

- **Layer 1 catches the bugs most likely to exist in code we just wrote.** The executor, the hook, and the provider have subtle logic (refs vs state, queue drain timing, cancel semantics) that's easier to pin down with direct API tests than to discover by clicking.
- **Speed.** ~30 tests run in ~600ms. Tight feedback loop encourages adding tests for every new behavior.
- **No browser install.** Playwright bundles ~few-hundred-MB of browser binaries. Fine for a developer machine; non-trivial for CI environments. Layer 1 has zero install footprint beyond what we already have.
- **Layer 2 is what marketing wants, not what correctness needs.** Green E2E runs make a better external story, but they don't catch race conditions inside the hook better than Layer 1 does. The first Zustand regression — caught later — would have been a Layer 1 catch (adapter tests via `useStore`) had we written it sooner.

## Rejected alternatives

- **Both layers immediately** — ~1 hour total but doubles the surface to maintain. Layer 1 first, Layer 2 when there's a concrete consumer-facing flow that needs end-to-end verification.
- **Vitest browser mode** — uses Playwright as the runner under the hood, gives DOM-level fidelity without dev-server orchestration. Strongest for component-isolation tests; weaker for "does the app work" verification. Defer along with Layer 2.
- **Cypress instead of Playwright** — broadly equivalent; Playwright wins on TS DX and `page.clock` for deterministic timer control. If/when we add browser tests, Playwright is the pick.

## Consequences

- 44 tests across 3 files (`useLocalActions.test.ts`, `StoreProvider.test.tsx`, `adapters/adapters.test.tsx`).
- Bug discovery has been concentrated in the Layer 1 pass: the same-tick concurrency bug ([0003](0003-refs-based-in-flight-tracking.md)), the queue-drain-on-cancel decision ([0004](0004-cancel-drops-queued-backlog.md)), the SimpleAdapter reset bug, and the Zustand getSnapshot stability bug all surfaced through writing hook tests.
- "I haven't verified the UI in a browser" remains an explicit caveat after every UI-touching task. Layer 2 closes that gap when we decide it's worth the setup cost.
