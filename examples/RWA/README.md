# RWA — Cypress Real World App, on input-actions

A focused subset of the [Cypress Real World App](https://github.com/cypress-io/cypress-realworld-app) rewritten with `@input-actions/redux`. The Cypress team chose to drive their RWA with XState because the app's flows naturally fit a state-machine model — auth, multi-step transactions, optimistic likes. This example takes the same flows and expresses them with `input-actions`' built-in FSM + actions-as-data pipeline.

## What's in scope

- **Auth FSM** — `unauthenticated → signing-in → authenticated → signing-out`
- **Transaction feed** with three tabs (public / contacts / personal) and paged loading
- **Transaction detail** with optimistic likes and comments
- **New-transaction multi-step FSM** — `idle → amount → recipient → review → submitting → done | failed`
- **Bank accounts** — list, add, delete

What's not in scope (would be a v2): contacts management UI, notifications panel, real-time websocket updates, profile/settings.

## Library features exercised

| Feature | Where |
|---|---|
| Redux Toolkit adapter | `src/store.ts` |
| Two parallel state machines | `src/machines.ts` — `authMachine` + `newTxMachine` |
| `onEnter` async fetch | `signing-in` fires `login`, `submitting` fires `createTransaction` |
| Action-level `onSuccess` / `onError` | The async actions transition the machines without `useEffect` reactors |
| `machine/delay` | The `done` state schedules an auto-return to the feed after 1.5s |
| Invariants on FSM transitions | `recipient`'s entry is gated on a valid amount; `review`'s on a selected recipient |
| Machine-rooted bindings | `auth.controls` and `newtx.wizard` expose different handlers per mode |
| Factory bindings | `feed.tab`, `feed.open`, `tx.like`, `newtx.kind`, `newtx.recipient`, `bank.delete` |
| Optimistic updates | `tx.like` toggles immediately at the dispatch site; handler reverts on error |
| Async strategies | `prevent` everywhere — no duplicate logins, no double-submits, no thrash on the feed |
| Selector subscriptions | `useStore(s => prepareX(s), shallowEqualX)` with custom comparators per shape |

## How the auth flow closes its own loop

Clicking "Sign in" doesn't directly fire the async login — it transitions the FSM:

```ts
'auth.controls': {
  machine: 'auth',
  modes: {
    unauthenticated: {
      onSubmit: [
        ['action/event', 'event/preventDefault'],
        ['action/save', ['auth', 'error'], undefined],
        ['machine/transition', 'auth', 'signing-in'],
      ],
    },
    // ...
  },
}
```

The `signing-in` state's `onEnter` fires the login async:

```ts
'signing-in': {
  allowedTransitions: ['authenticated', 'unauthenticated'],
  onEnter: [
    ['action/async-prevent', 'auth', 'login', {
      onSuccess: [['machine/transition', 'auth', 'authenticated']],
      onError:   [['machine/transition', 'auth', 'unauthenticated']],
    }],
  ],
},
```

The async's `onSuccess` / `onError` fields complete the cycle. **No component watches `_async.auth` to dispatch a transition** — the action graph is the wiring.

## Timers without polluting the store — the Send Bonus offer

On login, the app starts a 10-minute *Send Bonus* promotion: send a payment in the next 10 minutes and the bank kicks in an extra $1 to the recipient. The banner across the top counts down second-by-second.

The whole feature is built around a deliberate split between **store-owned domain state** and **environment state observed via an external subscribable**:

| Concern | Where it lives | Why |
|---|---|---|
| Stable fact: *when the offer expires* | `state.offer.expiresAt: number \| null` | Single timestamp. Changes rarely (start, claim, cancel, expiry). Domain state. |
| Transient view: *how much time is left right now* | `useCountdown` from `@input-actions/timers` | Subscribes to a shared external clock; only the banner re-renders on tick. |
| One-shot expiry: *clear the offer when time runs out* | `useExpiry` from `@input-actions/timers` | One `setTimeout`. Re-arms on target change. No polling. |
| Did the offer apply to this transaction? | `createTransaction` handler reads `state.offer.expiresAt > Date.now()` at submit time | Decided at action time, not subscribed to. |

The bonus side effect: every transaction row's "X ago" label uses `useTimeAgo`, so the feed self-updates as rows age. Same shared 1Hz clock; 30 rows subscribe but only the row(s) crossing a boundary actually re-render (the selector returns the formatted string and `useSyncExternalStore` `Object.is`-compares it).

### Why the tick isn't in the store

Putting the per-second remaining time in global state would be a disaster:

- Every second, a `dispatch` fires. Redux DevTools fills with thousands of identical ticking entries; time-travel becomes useless.
- Every subscriber with a coarse selector re-renders once a second.
- Tests of state transitions get noisy.
- The "store as model" principle ([Data flow page](../../docs/src/content/docs/concepts/data-flow.mdx)) gets violated — a clock tick isn't domain state.

The store holds the **fact**. An external clock holds the **environment**. Components subscribe to whichever they need.

### The pattern in code

```tsx
import { useStore } from '@input-actions/core';
import { useCountdown, formatCountdown } from '@input-actions/timers';

export default function OfferBanner() {
  const expiresAt = useStore((s) => s.offer.expiresAt);
  const { remainingMs, isActive } = useCountdown(expiresAt);
  if (!isActive) return null;
  return (
    <div className="offer-banner">
      💸 Send Bonus active · <strong>{formatCountdown(remainingMs)}</strong>
    </div>
  );
}
```

```tsx
import { useDispatch, useStore } from '@input-actions/core';
import { useExpiry } from '@input-actions/timers';

export default function OfferExpiryWatch() {
  const expiresAt = useStore((s) => s.offer.expiresAt);
  const dispatch = useDispatch();
  useExpiry(expiresAt, () => {
    dispatch(['action/save', ['offer', 'expiresAt'], null]);
  });
  return null;
}
```

Two leaf components. Each owns one concern. Neither pollutes the store.

### Why a separate package for this

`@input-actions/timers` lives outside `@input-actions/core` because **time is environment state, not application state**. The package's clock is a module-scope `useSyncExternalStore` subscribable — same primitive `useStore` is built on, but pointed at a different source of truth. The same shape works for any other environment data (online/offline, viewport size, scroll, mouse, etc.). See the [data-flow concept page](../../docs/src/content/docs/concepts/data-flow.mdx) for the full principle.

## How optimistic likes work

The like binding *immediately* toggles + adjusts the count at the call site, then fires the async:

```ts
'tx.like': {
  onClick: (p) => [
    ['action/save', ['transactions', p.id, 'likedByMe'], !p.currentlyLiked],
    ['action/save', ['transactions', p.id, 'likeCount'],
      p.currentlyLiked ? p.currentCount - 1 : p.currentCount + 1],
    ['action/async-prevent', `like-${p.id}`, 'likeTransaction', p.id],
  ],
}
```

The handler reverts the optimistic write if the network call fails:

```ts
likeTransaction: async (txId) => {
  const before = getState().transactions[txId];
  try {
    await backend.likeTransaction(txId);
  } catch (e) {
    dispatch(['action/save', ['transactions', txId, 'likedByMe'], before.likedByMe]);
    dispatch(['action/save', ['transactions', txId, 'likeCount'], before.likeCount]);
    throw e;
  }
}
```

User clicks → heart fills instantly → small delay → reverts only if the backend rejected. The same pattern handles updates anywhere optimism makes sense.

## Run it

```sh
pnpm --filter input-actions-rwa-example dev   # http://localhost:3010/
```

Try:

- Sign in as any seeded user (`walter`, `skyler`, `hank`, `marie`, `jesse`) with any password.
- Click a few hearts on the feed — watch optimistic updates.
- Open a transaction, add a comment.
- Click `+ New`, walk through the multi-step transaction flow. ~1 in 5 attempts will fail to demonstrate the `failed → review | retry` recovery loop.
- Open Redux DevTools to step through every dispatched action — every machine transition shows up as a labelled entry with the literal tuple payload.

## Layout

```
src/
├── App.tsx              — provider + auth-mode-gated shell + view router
├── App.css              — styling
├── store.ts             — RTK store via @input-actions/redux
├── initialState.ts      — seeded users / banks / transactions
├── types.ts             — AppState, FSM mode unions
├── machines.ts          — authMachine, newTxMachine, validators
├── handlers.ts          — async handlers (closes over store)
├── mockBackend.ts       — in-memory backend with simulated latency
├── bindings.ts          — defineBindings: machine-rooted + flat + factory
├── prepare.ts           — pure selectors with shallow-equality comparators
└── components/
    ├── AuthScreen.tsx           — login form; auth.controls drives submit
    ├── TopBar.tsx               — nav + balance + sign out
    ├── FeedScreen.tsx           — three-tab list + pagination
    ├── TransactionDetail.tsx    — detail + likes + comments
    ├── NewTransaction.tsx       — multi-step wizard + per-step components
    ├── BanksScreen.tsx          — list + add + delete
    └── MachineInspector.tsx     — debug panel of both machines' modes
```

## Comparison with the original

| Concern | Cypress RWA (XState) | This example (input-actions) |
|---|---|---|
| State machines | Multiple charts (auth, transaction creation, ...) | Same conceptual shape; `authMachine` + `newTxMachine` |
| Async + FSM coordination | Invoked services with onDone/onError → next-state transitions | `onEnter` + action-level `onSuccess` / `onError` carrying `machine/transition` tuples |
| Store backing | XState + React useReducer | Redux Toolkit (DevTools time-travel) |
| Action shape | XState event objects | `input-actions` tuples |
| UI navigation | React Router | `state.view` slice + mode-keyed switch |
| Optimistic updates | Mutation in the chart + service reverts | Optimistic at call site; handler reverts on error |

Both express the same domain. The input-actions version trades a separate FSM library for one runtime that includes machines, async, bindings, and devtools in one piece.
