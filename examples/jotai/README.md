# Jotai example

Demonstrates input-actions and Jotai sharing the same underlying store — the structured app state is action-driven, while a couple of preference atoms use Jotai's `atomWithStorage` for free localStorage persistence.

## What it shows

- **One Jotai store, two surfaces.** `createStore()` from Jotai is created once in `src/store.ts`, then handed to both `<JotaiProvider>` (for `useAtom` / `useAtomValue`) AND `createJotaiStoreSync(initialState, { store: jotaiStore })` (for input-actions hooks). Subscriptions stay coherent across both.
- **`atomWithStorage` for persistence.** Theme and language preferences use Jotai's built-in localStorage adapter. The library writes through on every change and reads on first mount — no manual rehydration. This is the kind of capability the Jotai ecosystem brings for free.
- **Action-driven profile data.** Name / email / avatar fields use the standard input-actions API (`useStore` with selectors, `useDispatch`, `useAsyncOperation`). The async save flow uses the `prevent` strategy and surfaces `success` / `error` status from the lifecycle metadata at `_async['save-profile']`.
- **Theme applies app-wide.** `<ThemedShell>` reads `themeAtom` via Jotai and toggles a class on the wrapper — entirely a Jotai-side concern, no input-actions code involved.

## Why both libraries

The two libraries cover different idioms:

| Concern | Tool | Why |
|---|---|---|
| Structured form data, batched edits, async lifecycle | input-actions | Action tuples, declared concurrency strategies, machine integration if needed |
| Single persisted preference (theme, language) | Jotai `atomWithStorage` | One line, automatic localStorage round-trip, no boilerplate |
| Atomic ad-hoc bits of state (modal open/closed, etc.) | Jotai `atom` | Cheaper than carving out a store slice |
| Cross-component shared state in a feature module | input-actions | Path-based addressing fits structured data |

Both surfaces stay reactive over the same underlying store, so updates from one show up in the other.

## Run

```sh
pnpm install                                    # at workspace root
pnpm --filter input-actions-jotai-example dev   # opens http://localhost:3004
```

## Files

| File | Role |
|---|---|
| `src/store.ts` | Creates the shared Jotai store; defines `atomWithStorage` atoms; creates the input-actions adapter on the same store |
| `src/App.tsx` | Wraps tree in `<JotaiProvider>` + `<StoreProvider>`; reads `themeAtom` via Jotai's `useAtomValue` for the shell |
| `src/components/ProfileForm.tsx` | input-actions: `useStore(selector)`, `useDispatch`, `useAsyncOperation` |
| `src/components/Preferences.tsx` | Vanilla Jotai: `useAtom` against `atomWithStorage` atoms — no input-actions code in this component |
