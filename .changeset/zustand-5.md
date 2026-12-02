---
"@input-actions/zustand": minor
---

Support Zustand 5. The peer range is now `^4.3.0 || ^5.0.0`. Earlier 4.x releases never worked: the adapter imported a named `create` export that Zustand added in 4.3.0, so it failed to load on 4.0–4.2.

The adapter now builds on `zustand/vanilla`, so it no longer loads Zustand's React bindings.

Fixed: `action/delete` on a top-level key, and `action/reset` with no path, left the old keys in the store, because Zustand's `set` merges by default. The adapter now replaces the state.
