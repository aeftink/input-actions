---
"@input-actions/core": minor
---

Add `configureLogging()`, which now reaches the library's own loggers (previously `enableDebugLogging()` and `disableLogging()` didn't), and an `@input-actions/core/adapter` entry for adapter authors. Internal root exports are deprecated: `executeActions`, `extractEventData`, the path helpers, the `logger`/`debug`/`info`/`warn`/`error` shortcuts, the re-exported React types and the unused component prop types. They keep working until the pre-1.0 review.
