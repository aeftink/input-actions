---
"@input-actions/core": patch
---

The packages are now built and tested on React 19, and CI also builds and tests them on React 18. `HydrateStore`'s declared return type now imports `JSX` from `react` instead of `react/jsx-runtime`; both resolve to the same type on React 18 and 19.
