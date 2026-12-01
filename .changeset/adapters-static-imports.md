---
"@input-actions/zustand": minor
---

The Zustand, Jotai, MobX and thi.ng adapters now import their store library statically, so `createXStoreSync` works with no preload (at module scope and during SSR); the async `createXStore` and `ensureXLoaded` still work and resolve immediately.
