# Chat & Cart example

Demonstrates state machines, async normalization, and a local form alongside global state.

## What it shows

- **Two machines in one store** — `chat` (`idle → sending → idle | error`) and `cart` (`browsing → reviewing → checkout → processing → confirmed → browsing`). Defined in `src/store.ts`, registered on the provider in `src/App.tsx`.
- **Async normalization** — handlers return `{ data, successActions }`. The actions push the result into the domain shape (`state.messages`, `state.order`) and transition the relevant machine. The `_async[opId]` record is just lifecycle metadata; the data lives where you want it.
- **Machine-driven UI** — `Cart.tsx` renders one subview per machine mode. The machine decides what's visible; the UI doesn't track modes itself.
- **Local form, global action** — `MessageComposer.tsx` keeps its draft text in `useLocalActions` (component-local; not in the store). On send, it dispatches a global action that drives the chat machine and runs the handler.
- **Singular async hook** — `useAsyncOperation('place-order')` and `useAsyncOperation('send-message')`. Spread fields + `isLoading` / `hasError` + auto-clear on unmount.
- **`onEnter` side effects** — entering `confirmed` clears the cart automatically.

## Run

```sh
npm install
npm run dev
```

Opens at http://localhost:3001.

## Files

| File | Role |
|---|---|
| `src/store.ts` | Domain types, machines, async handlers, store factory |
| `src/App.tsx` | Wraps everything in `StoreProvider` |
| `src/components/Chat.tsx` | Message list + composer |
| `src/components/MessageComposer.tsx` | Local form, global send |
| `src/components/Cart.tsx` | Machine-driven cart subviews |
