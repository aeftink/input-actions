---
"@input-actions/timers": patch
---

Fix stale times when the shared clock isn't ticking. Server renders used the time the module loaded, so a long-running server rendered `useTimeAgo` labels relative to its start, causing hydration mismatches. In the browser, the first component to mount after an idle stretch briefly showed an out-of-date time. The clock now catches up when read without a running tick, at most once a second.
