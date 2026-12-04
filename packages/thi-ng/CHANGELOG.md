# @input-actions/thi-ng

## 0.4.0

### Patch Changes

- Updated dependencies [[`d774a0b`](https://github.com/aeftink/input-actions/commit/d774a0be3208b8f548ebd98f41a93a25193a62f7)]:
  - @input-actions/core@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [[`5e74345`](https://github.com/aeftink/input-actions/commit/5e74345d0415dc6030628557680ea9fb7378c603), [`9627fc1`](https://github.com/aeftink/input-actions/commit/9627fc1987c3aa58aaa870d91cfaa7a7d45a89a3)]:
  - @input-actions/core@0.3.0

## 0.2.2

### Patch Changes

- [#36](https://github.com/aeftink/input-actions/pull/36) [`cf6251b`](https://github.com/aeftink/input-actions/commit/cf6251bb2826010f6bc8fab7eef23faaca88a064) Thanks [@aeftink](https://github.com/aeftink)! - Package-level descriptions for the API reference, and a link from `Action` to the action types page. Doc comments only.

- [#44](https://github.com/aeftink/input-actions/pull/44) [`d01c878`](https://github.com/aeftink/input-actions/commit/d01c87855d3893ac1627e91ea55cf41892a504a4) Thanks [@aeftink](https://github.com/aeftink)! - Each package's `homepage` now points at its page on the documentation site instead of its folder on GitHub.

- [#40](https://github.com/aeftink/input-actions/pull/40) [`bd6cbc4`](https://github.com/aeftink/input-actions/commit/bd6cbc44072029bf47698354a8295cbef75cbfc1) Thanks [@aeftink](https://github.com/aeftink)! - `actions([])` and `useActions()([])` now build a handler that does nothing. Before, the empty list was read as one malformed action and the handler threw. `ThingAdapter.clearHistory()` now documents that it doesn't notify subscribers, since state is unchanged.
- Updated dependencies [[`cf6251b`](https://github.com/aeftink/input-actions/commit/cf6251bb2826010f6bc8fab7eef23faaca88a064), [`d01c878`](https://github.com/aeftink/input-actions/commit/d01c87855d3893ac1627e91ea55cf41892a504a4), [`bd6cbc4`](https://github.com/aeftink/input-actions/commit/bd6cbc44072029bf47698354a8295cbef75cbfc1), [`e4d8324`](https://github.com/aeftink/input-actions/commit/e4d8324a57072a496a2fd03d98e23193e8e69438)]:
  - @input-actions/core@0.2.2

## 0.2.1

### Patch Changes

- [#31](https://github.com/aeftink/input-actions/pull/31) [`650f91f`](https://github.com/aeftink/input-actions/commit/650f91fc263d1277c8ff776a5e8aa02874608aab) Thanks [@aeftink](https://github.com/aeftink)! - Correct the copyright holder in LICENSE to "input-actions contributors". The first release published through npm trusted publishing.
- Updated dependencies [[`650f91f`](https://github.com/aeftink/input-actions/commit/650f91fc263d1277c8ff776a5e8aa02874608aab)]:
  - @input-actions/core@0.2.1

## 0.2.0

### Patch Changes

- [#29](https://github.com/aeftink/input-actions/pull/29) [`fbb6174`](https://github.com/aeftink/input-actions/commit/fbb61741daf5e83639bf8786e4a920304fafae93) Thanks [@aeftink](https://github.com/aeftink)! - Adapters import their helpers from `@input-actions/core/adapter` instead of the core root. No API change.

- [#30](https://github.com/aeftink/input-actions/pull/30) [`147760b`](https://github.com/aeftink/input-actions/commit/147760b8d58b7606b7bb616eb3cc9aa4c3e8d774) Thanks [@aeftink](https://github.com/aeftink)! - Every public export now has TSDoc, shown in editor hovers.
  
  Deprecated four unused types and one internal one: `EventExtractionContext`, `LocalActionsOptions`, `StoreSubscriptionCallback`, `StoreUnsubscribe`, and `MachineExecutionContext`. They keep working until the review before 1.0.
- Updated dependencies [[`a2ce25a`](https://github.com/aeftink/input-actions/commit/a2ce25a864241ea7949a2114601cc8dea35f5368), [`9c3e0f7`](https://github.com/aeftink/input-actions/commit/9c3e0f7ce19cd457ce878393e544e01c76476643), [`c58a46e`](https://github.com/aeftink/input-actions/commit/c58a46e457f13b50e1bea9a90a7f76498350240a), [`147760b`](https://github.com/aeftink/input-actions/commit/147760b8d58b7606b7bb616eb3cc9aa4c3e8d774)]:
  - @input-actions/core@0.2.0

## 0.1.1

### Patch Changes

- Updated dependencies [[`6d2243a`](https://github.com/aeftink/input-actions/commit/6d2243a0e0b188ad6ef59a29b5b02d0060d2fbe5), [`ce901ae`](https://github.com/aeftink/input-actions/commit/ce901ae69da135917b45d9461bb2203905fd1f7f)]:
  - @input-actions/core@0.1.1

## 0.1.0

### Patch Changes

- Updated dependencies [[`23f41ca`](https://github.com/aeftink/input-actions/commit/23f41ca6543d68a38228d1a706ef4e3f5cc85e0c)]:
  - @input-actions/core@0.1.0
