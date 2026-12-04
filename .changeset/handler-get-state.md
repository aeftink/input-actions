---
"@input-actions/core": minor
---

Async handlers now receive `getState` alongside `signal` in their last argument, typed as the new `AsyncHandlerContext<TState>`. It returns the state when called, so a handler can read what to send (`getState().form`) instead of the action carrying a copy from the render that built it. Existing handlers are unaffected.
