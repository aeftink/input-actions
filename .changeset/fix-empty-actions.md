---
"@input-actions/core": patch
"@input-actions/thi-ng": patch
---

`actions([])` and `useActions()([])` now build a handler that does nothing. Before, the empty list was read as one malformed action and the handler threw. `ThingAdapter.clearHistory()` now documents that it doesn't notify subscribers, since state is unchanged.
