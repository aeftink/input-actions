# Chat — comprehensive example

A mocked real-time chat that exercises most of `@input-actions/core` end to end:

| Library feature | Where it shows up |
|---|---|
| Redux Toolkit adapter | `src/store.ts` — `createReduxStoreSync` with top-level await |
| Connection FSM | `src/machine.ts` — disconnected → connecting → connected → reconnecting; `onEnter('connected')` flushes the outbox |
| All five async strategies | `src/bindings.ts` + `src/handlers.ts` (see the table below) |
| Phase 1 flat bindings | `composer.draft`, `search.input`, `channel.new` |
| Phase 1 factory bindings | `composer.send` (reads draft + connection state from caller) |
| Phase 2 machine-rooted bindings | `connection.controls` (handlers vary per FSM mode) |
| `useLocalActions` | `NewChannelModal` — form state local, success path dispatches into the global store |
| Selector-based subscriptions | `useStore(s => ...)` everywhere, with `isEqual` for arrays |
| Action-level `onSuccess` / `onError` | `connection.controls` connect dispatch transitions the FSM as data |
| Event placeholders | `'event/target.value'`, `'event/timestamp'` in `composer.draft` |

## Async strategy map

| Operation | Strategy | Why |
|---|---|---|
| `connect` | `prevent` | One connection attempt at a time |
| `sendMessage` | `queue` | Drained in order; server-confirmed messages append in send order |
| `loadHistory` | `allow` | Per-channel fetches are independent |
| `searchMessages` | `debounce` (200 ms) + cancel-via-signal | Coalesces keystrokes; older queries aborted by the AbortSignal |
| `flushOutbox` | `allow` (one-shot per onEnter) | Reads outbox and fans out queued sends |
| `createChannel` (local) | `prevent` | No double-submits on the modal |

## State machine

```
disconnected ─ Connect ─▶ connecting ─ success ─▶ connected ─ Disconnect ─▶ disconnected
                              │                       │
                              error                   drop (manual transition wired
                              ▼                       in to demo reconnecting)
                         disconnected             reconnecting
```

`onEnter('connected')` dispatches `flushOutbox`, which reads `state.outbox` and emits one queued `sendMessage` per pending entry. Try it: turn off the connection, type 2-3 messages, then reconnect — watch them drain.

## Walkthrough

1. **Connect** — top-right button. Random ~1-in-6 failure simulates real networks; an error appears in the bar; click again to retry.
2. **Send messages** — the composer's "Send" button is a factory binding. Online it queues a send; offline it pushes to the outbox.
3. **Search** — type in the top search box. Watch the message view swap to results. Older queries get cancelled — you can see this if the network is throttled.
4. **Switch channels** — clicking a channel cancels any in-flight search and fires a history load for the new channel.
5. **New channel** — `+` next to "Channels" opens a modal. Form state is local; success dispatches into the global store.

## Run

```sh
pnpm --filter input-actions-chat-example dev   # port 3008
```

## Layout

```
src/
├── App.tsx              — provider + layout + background tickers
├── store.ts             — RTK store via @input-actions/redux
├── initialState.ts      — seed channels + me
├── types.ts             — AppState, Message, Channel, ...
├── machine.ts           — connectionMachine
├── handlers.ts          — async handlers (close over the store)
├── bindings.ts          — defineBindings (flat + factory + machine-rooted)
├── mockBackend.ts       — latency, failures, presence + message tickers
└── components/
    ├── ConnectionBar.tsx     — machine-rooted controls
    ├── ChannelList.tsx       — factory binding per channel
    ├── MessageView.tsx       — selector subscriptions + search overlay
    ├── Composer.tsx          — factory binding; online/offline paths
    ├── SearchBar.tsx         — debounced search
    ├── PresencePanel.tsx     — narrow-slice selectors
    ├── OutboxPanel.tsx       — visible queue
    └── NewChannelModal.tsx   — useLocalActions + global dispatch on success
```
