---
"@input-actions/core": patch
---

`searchAsYouType` now waits for its `delay` (default 300 ms) before searching. It ignored `delay` and searched on every keystroke.

The `debounce` strategy now aborts the previous call for the same operation id if it's still running when the next one starts. Before, both ran, and a slow earlier response could overwrite the newer one's result and fire its own `onSuccess`.
