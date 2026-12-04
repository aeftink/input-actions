# RWA — Cypress Real World App on Next.js 16

The Cypress RWA, rewritten as a Next.js 16 App Router app with cookie-based session auth and **Server Actions for every mutation**. Demonstrates how `input-actions` slots into a modern SSR React app: the application store stays the client-side source of truth for UI state and orchestration, while persistence, auth, and authoritative writes live on the server.

## Architecture

```
Server (Node.js)                                  Client (browser)
─────────────────                                ───────────────────
lib/server/                                      lib/
  backend.ts   ← mock "database"                    types.ts
  session.ts   ← cookie auth                        machines.ts
                                                    bindings.ts
app/(authenticated)/                                handlers.ts  ← wraps Server Actions
  layout.tsx   ← reads session, fetches            prepare.ts
                  initial data, hydrates →
  actions.ts   ← every mutation as          →    components/
                  Server Action                     AppProviders.tsx  ← SimpleStore
                                                    TopBar / OfferBanner / ...
```

**Auth**: a single `httpOnly` cookie holds the user id. The layout reads it server-side via `readSession()`. No session token in the client store; the store mirrors `currentUserId` for convenience only. Every Server Action re-reads the session — a stolen client state can't bypass the cookie gate.

**Mutations**: every write is a Server Action. The mock backend lives server-only. The client's input-actions handlers wrap Server Action calls; on resolution they dispatch the authoritative result back into the store. Optimistic updates (likes) still happen at the dispatch site for instant feedback; the server's response reconciles the count when it arrives.

**Reads / SSR**: each authenticated page is a Server Component that fetches its initial data from the mock backend. Data is passed to a Client Component (which uses input-actions hooks for interactivity). The first paint shows real content; client hydration takes over for subsequent interactions.

## How the SSR pattern works for input-actions

The bridge is one Client Component: `components/AppProviders.tsx`.

1. Server reads the session, fetches the initial page data.
2. Server passes the data as a JSON-serializable `InitialAppData` prop to `<AppProviders initialData={...}>`.
3. `AppProviders` is `'use client'`; on first render in the browser it calls `createSimpleStore(buildInitialState(initialData))`.
4. The store survives StrictMode double-mounts via `useMemo`. Same `<StoreProvider>` underneath.
5. After hydration, the client store owns all subsequent UI state. Mutations dispatch through input-actions handlers, which call Server Actions, which return canonical results that get dispatched back in.

The store is **per-page-render** on the server side (a Server Component never creates one) and **per-session** on the client. There's no shared singleton, no top-level await, no dynamic import dance. SimpleStore is synchronous and SSR-friendly — exactly the right primitive for this build.

## What's still in the input-actions store

| Concern | Where |
|---|---|
| Feed list + transaction records | Server-fetched, hydrated on mount; client store after that |
| Current user (mirror of session) | Hydrated from cookie at layout time |
| New-transaction wizard FSM | Client store — multi-step UI logic |
| Optimistic like toggle | Client store — server reconciles after |
| Comment composer draft | Client store |
| Bank form | Client store |
| Send Bonus expiry | Server stamps initial value; client owns countdown + expiry watcher |
| Notifications | Client store (toast UX is client-only) |
| Search query + results | Client query, server search action, results into store |

## What lives on the server only

| Concern | Where |
|---|---|
| Session cookie | `lib/server/session.ts` |
| Mock database (users, transactions, banks) | `lib/server/backend.ts` |
| Authentication | `app/login/actions.ts` (Server Actions) |
| Every persistent mutation | `app/(authenticated)/actions.ts` |
| Initial data for each route | Server Components in `app/(authenticated)/**/page.tsx` |

## Notable adaptations from the Vite version

- **No real-time mock-backend ticker.** Replaced with a `simulateActivityAction` Server Action that the client polls every 12s. Server is now authoritative for "what activity happened."
- **No client-side mock backend.** All data flows through Server Actions, even reads. Eliminates the cross-tab inconsistency the Vite version had.
- **No state-based routing.** URLs are the source of truth (`/feed`, `/transactions/[id]`, `/transactions/new`, `/banks`). `state.view` is gone.
- **SimpleStore instead of Redux.** SSR + dynamic-import adapter loading don't mix cleanly; SimpleStore is the synchronous primitive. Redux DevTools' time-travel value is also diminished in an SSR app where you reload to test.
- **Hydration-safe timer hooks.** `OfferBanner` gates on a `mounted` flag because the wall clock differs between server and client renders — the brief blank-until-mounted prevents a hydration mismatch.

## Run

```sh
pnpm --filter input-actions-rwa-example dev   # http://localhost:3010/
pnpm --filter input-actions-rwa-example build
pnpm --filter input-actions-rwa-example start
```

### Tests

```sh
pnpm --filter input-actions-rwa-example test          # Vitest: handlers, machines, bindings, selectors
pnpm test:e2e                                         # Playwright, from the repo root
```

The Playwright tests in `e2e/` run against the production build on port 3011: sign-in and sign-out, the feed, likes, the payment wizard including the insufficient-funds path, comments, and banks. Each test that changes data signs up its own user, and any browser console error fails the test, which catches hydration mismatches. Turbo builds the app first. The first time, install the browser with `pnpm --filter input-actions-rwa-example exec playwright install chromium`.

Sign in as `walter`, `skyler`, `hank`, `marie`, or `jesse` with any password. To exercise the FSM's `failed → retry` path, try paying more than the signed-in user's balance — the server rejects it with an "Insufficient funds" message and the wizard moves to the `failed` state where you can go back or retry.

## Layout

```
examples/RWA/
├── app/
│   ├── layout.tsx               – HTML shell
│   ├── globals.css
│   ├── page.tsx                 – redirects based on session
│   ├── login/
│   │   ├── page.tsx             – Server Component; redirects authed users
│   │   ├── AuthScreen.tsx       – two-tab login/signup
│   │   └── actions.ts           – login, signup Server Actions
│   └── (authenticated)/
│       ├── layout.tsx           – session check, initial-data fetch, AppProviders
│       ├── actions.ts           – Server Actions for all mutations
│       ├── feed/
│       │   ├── page.tsx         – feed route (Server Component)
│       │   └── FeedClient.tsx   – tabs, search, list, likes
│       ├── transactions/
│       │   ├── [id]/
│       │   │   ├── page.tsx     – fetches tx + users server-side
│       │   │   └── DetailClient.tsx
│       │   └── new/
│       │       ├── page.tsx     – fetches contacts server-side
│       │       └── NewTxClient.tsx  – multi-step FSM wizard
│       └── banks/
│           ├── page.tsx         – fetches banks server-side
│           └── BanksClient.tsx
├── components/
│   ├── AppProviders.tsx         – client root: SimpleStore + bindings + machines + handlers
│   ├── TopBar.tsx
│   ├── OfferBanner.tsx          – useCountdown, mounted-gated for SSR
│   ├── OfferExpiryWatch.tsx     – useExpiry
│   ├── NotificationsPanel.tsx
│   └── IncomingTickerWatch.tsx  – polls simulateActivityAction
├── lib/
│   ├── server/                  – server-only modules
│   │   ├── backend.ts
│   │   └── session.ts
│   ├── types.ts
│   ├── state.ts                 – buildInitialState
│   ├── machines.ts              – newTxMachine
│   ├── bindings.ts
│   ├── handlers.ts              – async handlers that wrap Server Actions
│   └── prepare.ts               – selectors
├── e2e/                         – Playwright smoke tests
├── next.config.ts
├── package.json
└── tsconfig.json
```
