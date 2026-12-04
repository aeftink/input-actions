# @input-actions/core

## 0.4.0

### Minor Changes

- [#54](https://github.com/aeftink/input-actions/pull/54) [`d774a0b`](https://github.com/aeftink/input-actions/commit/d774a0be3208b8f548ebd98f41a93a25193a62f7) Thanks [@aeftink](https://github.com/aeftink)! - Async handlers now receive `getState` alongside `signal` in their last argument, typed as the new `AsyncHandlerContext<TState>`. It returns the state when called, so a handler can read what to send (`getState().form`) instead of the action carrying a copy from the render that built it. Existing handlers are unaffected.

## 0.3.0

### Minor Changes

- [#49](https://github.com/aeftink/input-actions/pull/49) [`5e74345`](https://github.com/aeftink/input-actions/commit/5e74345d0415dc6030628557680ea9fb7378c603) Thanks [@aeftink](https://github.com/aeftink)! - `HydrateStore` is no longer beta. Its App Router behaviour is confirmed against the published packages: a server page can build actions with core's helpers and render `HydrateStore`, under a client provider rendered from a server layout. The data is in the server HTML, the page hydrates without warnings, and client-side navigation to the page fills the store.

### Patch Changes

- [#45](https://github.com/aeftink/input-actions/pull/45) [`9627fc1`](https://github.com/aeftink/input-actions/commit/9627fc1987c3aa58aaa870d91cfaa7a7d45a89a3) Thanks [@aeftink](https://github.com/aeftink)! - The packages are now built and tested on React 19, and CI also builds and tests them on React 18. `HydrateStore`'s declared return type now imports `JSX` from `react` instead of `react/jsx-runtime`; both resolve to the same type on React 18 and 19.

## 0.2.2

### Patch Changes

- [#36](https://github.com/aeftink/input-actions/pull/36) [`cf6251b`](https://github.com/aeftink/input-actions/commit/cf6251bb2826010f6bc8fab7eef23faaca88a064) Thanks [@aeftink](https://github.com/aeftink)! - Package-level descriptions for the API reference, and a link from `Action` to the action types page. Doc comments only.

- [#44](https://github.com/aeftink/input-actions/pull/44) [`d01c878`](https://github.com/aeftink/input-actions/commit/d01c87855d3893ac1627e91ea55cf41892a504a4) Thanks [@aeftink](https://github.com/aeftink)! - Each package's `homepage` now points at its page on the documentation site instead of its folder on GitHub.

- [#40](https://github.com/aeftink/input-actions/pull/40) [`bd6cbc4`](https://github.com/aeftink/input-actions/commit/bd6cbc44072029bf47698354a8295cbef75cbfc1) Thanks [@aeftink](https://github.com/aeftink)! - `actions([])` and `useActions()([])` now build a handler that does nothing. Before, the empty list was read as one malformed action and the handler threw. `ThingAdapter.clearHistory()` now documents that it doesn't notify subscribers, since state is unchanged.

- [#33](https://github.com/aeftink/input-actions/pull/33) [`e4d8324`](https://github.com/aeftink/input-actions/commit/e4d8324a57072a496a2fd03d98e23193e8e69438) Thanks [@aeftink](https://github.com/aeftink)! - `searchAsYouType` now waits for its `delay` (default 300 ms) before searching. It ignored `delay` and searched on every keystroke.
  
  The `debounce` strategy now aborts the previous call for the same operation id if it's still running when the next one starts. Before, both ran, and a slow earlier response could overwrite the newer one's result and fire its own `onSuccess`.

## 0.2.1

### Patch Changes

- [#31](https://github.com/aeftink/input-actions/pull/31) [`650f91f`](https://github.com/aeftink/input-actions/commit/650f91fc263d1277c8ff776a5e8aa02874608aab) Thanks [@aeftink](https://github.com/aeftink)! - Correct the copyright holder in LICENSE to "input-actions contributors". The first release published through npm trusted publishing.

## 0.2.0

### Minor Changes

- [#28](https://github.com/aeftink/input-actions/pull/28) [`a2ce25a`](https://github.com/aeftink/input-actions/commit/a2ce25a864241ea7949a2114601cc8dea35f5368) Thanks [@aeftink](https://github.com/aeftink)! - Machine views are now one shared implementation with an exported `MachineView` type, returned by `useStateMachine` and `useLocalActions().getMachine`.
  
  - `canTransitionTo` and `validateTransition` now check from the latest mode and state when called. Before, the global hook paired the mode from its last render with the latest state, so a handler holding an older view could get the wrong answer.
  - With no machines configured, both forms now give the same rejection ("No state machines configured") and warn once.
  - New `useMachines()` (`@beta`) returns `getMachine(name)` for any configured machine, for use in loops and conditions.
  - New `StateMachineValidator.getMachineNames()`.

- [#24](https://github.com/aeftink/input-actions/pull/24) [`c58a46e`](https://github.com/aeftink/input-actions/commit/c58a46e457f13b50e1bea9a90a7f76498350240a) Thanks [@aeftink](https://github.com/aeftink)! - Add `configureLogging()`, which now reaches the library's own loggers (previously `enableDebugLogging()` and `disableLogging()` didn't), and an `@input-actions/core/adapter` entry for adapter authors. Internal root exports are deprecated: `executeActions`, `extractEventData`, the path helpers, the `logger`/`debug`/`info`/`warn`/`error` shortcuts, the re-exported React types and the unused component prop types. They keep working until the pre-1.0 review.

- [#30](https://github.com/aeftink/input-actions/pull/30) [`147760b`](https://github.com/aeftink/input-actions/commit/147760b8d58b7606b7bb616eb3cc9aa4c3e8d774) Thanks [@aeftink](https://github.com/aeftink)! - Every public export now has TSDoc, shown in editor hovers.
  
  Deprecated four unused types and one internal one: `EventExtractionContext`, `LocalActionsOptions`, `StoreSubscriptionCallback`, `StoreUnsubscribe`, and `MachineExecutionContext`. They keep working until the review before 1.0.

### Patch Changes

- [#23](https://github.com/aeftink/input-actions/pull/23) [`9c3e0f7`](https://github.com/aeftink/input-actions/commit/9c3e0f7ce19cd457ce878393e544e01c76476643) Thanks [@aeftink](https://github.com/aeftink)! - README: the "Why" section shows a full flow, with a state machine that runs the request on entry and machine-rooted bindings that change the controls per mode.

## 0.1.1

### Patch Changes

- [#19](https://github.com/aeftink/input-actions/pull/19) [`6d2243a`](https://github.com/aeftink/input-actions/commit/6d2243a0e0b188ad6ef59a29b5b02d0060d2fbe5) Thanks [@aeftink](https://github.com/aeftink)! - README: event handlers use `actions(...)` (`useActions()` globally, `actions` from `useLocalActions`), imports name the scoped packages, and adapter stores come from their own packages.

- [#22](https://github.com/aeftink/input-actions/pull/22) [`ce901ae`](https://github.com/aeftink/input-actions/commit/ce901ae69da135917b45d9461bb2203905fd1f7f) Thanks [@aeftink](https://github.com/aeftink)! - READMEs: the Zustand, Jotai, thi.ng and MobX store factories are shown in their async form (their sync forms need the library loaded first), and the ESLint plugin's links work on npm.

## 0.1.0

### Minor Changes

- [#15](https://github.com/aeftink/input-actions/pull/15) [`23f41ca`](https://github.com/aeftink/input-actions/commit/23f41ca6543d68a38228d1a706ef4e3f5cc85e0c) Thanks [@aeftink](https://github.com/aeftink)! - First public release. Every `@input-actions/*` package ships at the same version as native ES modules, with React 18 and 19 supported.
