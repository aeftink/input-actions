# @input-actions/timers

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.2

### Patch Changes

- [#36](https://github.com/aeftink/input-actions/pull/36) [`cf6251b`](https://github.com/aeftink/input-actions/commit/cf6251bb2826010f6bc8fab7eef23faaca88a064) Thanks [@aeftink](https://github.com/aeftink)! - Package-level descriptions for the API reference, and a link from `Action` to the action types page. Doc comments only.

- [#44](https://github.com/aeftink/input-actions/pull/44) [`d01c878`](https://github.com/aeftink/input-actions/commit/d01c87855d3893ac1627e91ea55cf41892a504a4) Thanks [@aeftink](https://github.com/aeftink)! - Each package's `homepage` now points at its page on the documentation site instead of its folder on GitHub.

- [#38](https://github.com/aeftink/input-actions/pull/38) [`febcafe`](https://github.com/aeftink/input-actions/commit/febcafe8ee612256382b5d9ca460f9a95a0c34d2) Thanks [@aeftink](https://github.com/aeftink)! - Fix stale times when the shared clock isn't ticking. Server renders used the time the module loaded, so a long-running server rendered `useTimeAgo` labels relative to its start, causing hydration mismatches. In the browser, the first component to mount after an idle stretch briefly showed an out-of-date time. The clock now catches up when read without a running tick, at most once a second.

## 0.2.1

### Patch Changes

- [#31](https://github.com/aeftink/input-actions/pull/31) [`650f91f`](https://github.com/aeftink/input-actions/commit/650f91fc263d1277c8ff776a5e8aa02874608aab) Thanks [@aeftink](https://github.com/aeftink)! - Correct the copyright holder in LICENSE to "input-actions contributors". The first release published through npm trusted publishing.

## 0.2.0

### Patch Changes

- [#30](https://github.com/aeftink/input-actions/pull/30) [`147760b`](https://github.com/aeftink/input-actions/commit/147760b8d58b7606b7bb616eb3cc9aa4c3e8d774) Thanks [@aeftink](https://github.com/aeftink)! - Every public export now has TSDoc, shown in editor hovers.
  
  Deprecated four unused types and one internal one: `EventExtractionContext`, `LocalActionsOptions`, `StoreSubscriptionCallback`, `StoreUnsubscribe`, and `MachineExecutionContext`. They keep working until the review before 1.0.

## 0.1.1

### Patch Changes

- [#20](https://github.com/aeftink/input-actions/pull/20) [`69ab30a`](https://github.com/aeftink/input-actions/commit/69ab30a4dee0d0b00a8da7681b2bb1585d9945f9) Thanks [@aeftink](https://github.com/aeftink)! - Remove the deprecated `@input-actions/timers/dist/clock` export. Import the clock test helpers from `@input-actions/timers/testing` instead.

## 0.1.0

No changes in this release.
