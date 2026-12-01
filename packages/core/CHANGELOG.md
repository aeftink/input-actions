# @input-actions/core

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
