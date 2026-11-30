# @input-actions/timers

Time-based primitives backed by a single shared external store. Companion package to `@input-actions/core` — covers the cases where state is changing fast and would only pollute the application store if kept there (countdowns, "X ago" displays, one-shot expiry timers).

No dependency on `@input-actions/core` — these hooks work in any React app. The conceptual fit with `input-actions` is the data-flow rule: *state that changes orthogonally to user intent belongs outside the store*.

## Install

```sh
pnpm add @input-actions/timers
```

## Quick reference

```ts
import {
  useClock,         // ticks every second; returns Date.now()
  useCountdown,     // derived view from a target timestamp
  useExpiry,        // one-shot setTimeout that fires a callback at a target
  useTimeAgo,       // live "5m ago" string that only re-renders on boundaries
  formatCountdown,  // duration → "M:SS"
  timeAgo,          // pure formatter for relative time
} from '@input-actions/timers';
```

## Architecture

A single module-scope `setInterval` runs at 1Hz (lazily — only while at least one component is subscribed). All consumers subscribe to the same clock via `useSyncExternalStore`. The clock module never imports React state or any application code; it's pure environment.

```
            ┌────────────────────────────────┐
            │   clock module (singleton)     │
            │   one setInterval, listeners   │
            └──────────┬─────────────────────┘
                       │  notify on tick
   ┌───────────────────┼───────────────────┐
   ▼                   ▼                   ▼
useCountdown        useTimeAgo          useClock
   │                   │                   │
   │                   │ selector returns  │
   │                   │  formatted string │
   │                   │ — only re-renders │
   │                   │   on boundary     │
```

`useTimeAgo` is the load-bearing example of why an external store wins over a per-component hook: the selector is the *formatted string* (`'5m ago'`), and `useSyncExternalStore` `Object.is`-compares it across ticks. 30 transaction rows showing the same string subscribe to one clock but only re-render when their *own* boundary crosses. A per-component `useState(Date.now()) + setInterval` would re-render every consumer every tick.

## API

### `useClock(): number`

Returns the current `Date.now()`. The component re-renders every second. **Most consumers want a higher-level hook instead** — `useClock` directly is best avoided in favour of `useCountdown` / `useTimeAgo`, which narrow the re-render trigger to a derived value.

### `useCountdown(target: number | null): CountdownView`

Returns `{ remainingMs, isActive, isExpired }`. Re-renders once per second while the countdown is active.

```tsx
function OfferBanner() {
  const expiresAt = useStore((s) => s.offer.expiresAt);
  const { remainingMs, isActive } = useCountdown(expiresAt);
  if (!isActive) return null;
  return <div>{formatCountdown(remainingMs)} remaining</div>;
}
```

### `useExpiry(target: number | null, onExpire: () => void): void`

Schedules one `setTimeout` for `target - Date.now()`. Fires `onExpire` exactly once when reached; re-arms when `target` changes; cleans up on unmount. Pass `null` to disarm.

```tsx
function OfferExpiryWatch() {
  const expiresAt = useStore((s) => s.offer.expiresAt);
  const dispatch = useDispatch();
  useExpiry(expiresAt, () => {
    dispatch(['action/save', ['offer', 'expiresAt'], null]);
  });
  return null;
}
```

The callback can change between renders without re-arming — internally it's stashed in a ref.

### `useTimeAgo(timestamp: number): string`

Returns a live "X ago" string. Re-renders only when the string crosses a boundary (`'just now'` → `'1m ago'` → `'2m ago'` → ...). Use freely in lists.

```tsx
function TxRow({ tx }) {
  return <span>{useTimeAgo(tx.createdAt)}</span>;
}
```

### `formatCountdown(ms: number): string`

Pure formatter — duration in ms to `'M:SS'`. No hooks involved.

### `timeAgo(timestamp: number, now: number): string`

Pure formatter for relative time. Used internally by `useTimeAgo` and exposed for tests / SSR / static rendering.

## Why a separate package

Time-changing state is fundamentally different from application state:

- It changes *orthogonally to user intent* — the clock doesn't care what the user is doing.
- It's read by display elements and rarely persists meaning across renders.
- Putting it in the application store would flood Redux DevTools, break time-travel, and force every subscriber to re-render on tick.

`@input-actions/core` is for what the user/app *intends*. `@input-actions/timers` is for what the *environment* is doing. Keeping them separate makes the discipline clear: anything that needs `useSyncExternalStore` against an *outside-React* source belongs in its own module — exactly what this package is for time, and exactly the shape you'd reach for if you were building hooks for mouse position, scroll position, or online/offline.

See the [data-flow concept page](https://github.com/your-org/input-actions/blob/main/docs/src/content/docs/concepts/data-flow.mdx) for the principle.

## Testing

The clock is a module-level singleton, so tests that mount these hooks should reset it between cases. The helpers are on a separate entry point:

```ts
import { __advanceForTest, __resetForTest } from '@input-actions/timers/testing';

beforeEach(() => __resetForTest());

// Move the clock and notify subscribers synchronously, without fake timers.
act(() => __advanceForTest(Date.now() + 60_000));
```

