---
id: 0030
title: Deprecate accidental exports; add core/adapter and configureLogging
status: accepted
date: 2026-12-01
supersedes: []
superseded_by: null
tags: [api, packaging, logging]
---

## Context

Core's root index exported internals along with its real API: the logger instance and its `debug`/`info`/`warn`/`error` shortcuts, the path helpers, the standalone `executeActions` and `extractEventData`, re-exported React types, and four component prop types nothing uses. Every root export is a semver promise once people depend on it. 0.1 is already on npm, so removing them now would break someone, and the plan is to remove nothing before the review before 1.0.

Adapters also imported their two helpers, `applyAction` and `createStoreLogger`, from the root, next to everything an app imports.

The logger had a bug too. Each logger copied the global config when it was created, and core creates its loggers when it's imported. So `enableDebugLogging()` and `disableLogging()` never reached the library's own logs.

## Decision

- **Deprecate, don't remove.** These root exports keep working and are marked `@deprecated` in TSDoc, with what to use instead:
  - `executeActions` and `extractEventData`
  - `getValueAtPath`, `setValueAtPath` and `getInitialValueAtPath`
  - `logger`, `debug`, `info`, `warn` and `error`
  - `ComponentType` and `ReactNode`
  - `FormField`, `UIComponentProps`, `DateInputProps` and `ButtonProps`

  They're declared as aliases, so the tag shows at every use. The pre-1.0 review decides whether to remove them.
- **`@input-actions/core/adapter`** exports what a store adapter needs: `applyAction` and `createStoreLogger`, plus the `Store` and `Action` types. The adapters in this repo import from it.
- **`applyAction` stays at the root, and isn't deprecated.** It's the pure reducer apps use in tests and to compute state on the server. The smoke test's Next server page does that, and the migration docs present it that way. The roadmap had planned to move it to `/adapter` only.
- **`configureLogging(config)`** is the one documented way to control logging. Loggers now keep only their own overrides, such as their prefix, and read the global config each time they log. That makes it, and the existing `enable…`/`disable…` helpers, reach every logger.

## Consequences

- No runtime export disappeared. The built root exports were checked against published 0.1.1: nothing is missing, and `configureLogging` is added.
- The API report (next roadmap item) will list the deprecated exports, so the pre-1.0 review has one place to decide them.
- In-repo code no longer uses deprecated exports. The global-state example calls `useExecuteActions()` instead of the standalone `executeActions`.
