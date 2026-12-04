# thi.ng/atom example

Demonstrates the `ThingAdapter` with `@thi.ng/atom`'s `History` wrapper — every dispatched action is automatically an undoable step. No middleware, no plugin, no extra reducers.

## What it shows

- **Built-in undo/redo.** The store is created with `{ history: { maxLen: 50 } }`. Every `dispatch(...)` records the previous state. The adapter exposes `undo()` / `redo()` / `canUndo()` / `canRedo()` / `clearHistory()` as extension methods.
- **`action/batch` for atomic undo steps.** `TodoComposer` adds a todo AND clears the input in one batch — undo rolls both back as a single step, not two.
- **Selector-narrowed subscriptions** as in other examples: `TodoList` selects `s.todos`, `TodoComposer` selects `s.draft`. Re-renders are scoped.
- **Direct adapter access for extensions.** Standard `useStore` / `useDispatch` hooks drive the action surface. `HistoryBar` imports the typed `ThingAdapter<AppState>` directly to reach `store.undo()` / `store.redo()` / `store.canUndo()` — those methods aren't on the abstract `Store<T>` interface, by design.

## Why this adapter vs. the others

| Adapter | Undo/redo story |
|---|---|
| Simple | Roll your own (stack of states) |
| Redux | Roll your own (`redux-undo` middleware or similar) |
| Zustand | Roll your own (history middleware add-on) |
| Jotai | Roll your own |
| **thi.ng** | **Built-in via `@thi.ng/atom`'s `History` class** |

It also stays cheap when you don't want history — pass nothing and the adapter is a thin wrapper over an `Atom<T>`, no overhead.

## Run

```sh
pnpm install
pnpm --filter input-actions-thing-example dev   # opens http://localhost:3005
```

## Files

| File | Role |
|---|---|
| `src/store.ts` | Creates `ThingAdapter` with `history: { maxLen: 50 }` |
| `src/App.tsx` | Wraps the tree in `StoreProvider` |
| `src/components/HistoryBar.tsx` | Reads `store.canUndo()` / `store.canRedo()`; calls `store.undo()` / `store.redo()` |
| `src/components/TodoComposer.tsx` | `useDispatch` + selector for `draft`; uses `action/batch` for atomic undo |
| `src/components/TodoList.tsx` | `useDispatch` + selector for `todos`; toggles + removes via dispatch |

## The composition seam

`HistoryBar` imports `store` directly (typed `ThingAdapter<AppState>`) rather than going through hooks. This is the explicit "I want adapter-specific features" pattern — application code that uses these features knows it's coupled to this adapter, and any other code (`TodoComposer`, `TodoList`) stays adapter-agnostic by using only the hooks.
