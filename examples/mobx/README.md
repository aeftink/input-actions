# MobX example

Demonstrates the `MobxAdapter` with MobX's `autorun` and `reaction` primitives observing the same backing observable that drives `useStore` / `useDispatch`.

## What it shows

- **Actions still go through input-actions.** `TodoComposer` and `TodoList` dispatch standard tuples. The MobX adapter routes them through `applyAction` and commits inside `runInAction`.
- **`autorun` updates the browser tab title.** Defined once in `src/store.ts`, after store creation. Reads `store.getBox().get()` — MobX tracks the read, re-runs the function on every change. Updates `document.title` to show the active todo count.
- **`reaction` feeds an in-app log.** `DebugLog.tsx` mounts a `reaction(() => store.getBox().get().todos, fn)` in a `useEffect`. The function pushes timestamped entries to local state on every todos change. Cleanup is automatic (reaction's disposer fires on unmount).
- **No mobx-react required.** The bridge between MobX and React is just `useStore` (which uses `useSyncExternalStore`). MobX's primitives run independently outside React.

## Why this adapter vs. the others

| Adapter | Distinguishing value |
|---|---|
| Simple, Redux, Zustand, Jotai, thi.ng | All require manual `subscribe` callbacks for non-React consumers |
| **MobX** | **`autorun` / `reaction` / `computed` track reads automatically — declare what to observe, MobX handles the rest** |

If your app has non-React consumers of state (analytics pipelines, debug overlays, side-effect logging, derived computations), MobX's primitives let you wire them up declaratively without writing subscription bookkeeping.

## The composition seam

`MobxAdapter.getBox()` returns the underlying `observable.box`. That's the adapter-specific extension — consumers who want MobX-native reactivity reach for it directly:

```ts
import { autorun, reaction, computed } from 'mobx';
import { store } from './store';

autorun(() => {
  const state = store.getBox().get();
  // ... runs on every change
});

const activeCount = computed(() =>
  store.getBox().get().todos.filter((t) => !t.done).length,
);
```

Everything else (`TodoComposer`, `TodoList`) uses only `@input-actions/core` hooks. Standard, adapter-agnostic.

## Run

```sh
pnpm install
pnpm --filter input-actions-mobx-example dev   # opens http://localhost:3006
```

## Files

| File | Role |
|---|---|
| `src/store.ts` | Creates `MobxAdapter`; declares the `autorun` that updates `document.title` |
| `src/App.tsx` | Wraps the tree in `StoreProvider`; layout |
| `src/components/TodoComposer.tsx` | `useDispatch` + selector for `draft`; `action/batch` for atomic add |
| `src/components/TodoList.tsx` | `useDispatch` + selector for `todos`; toggle + remove |
| `src/components/DebugLog.tsx` | Vanilla MobX `reaction` feeding a local-state log; no `useStore` involved |
