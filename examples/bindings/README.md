# Bindings example

Two columns, one shared `@input-actions/core` store.

| Column | What it shows |
|---|---|
| Left  — *inline* | Components dispatch action tuples inline in JSX. Same authoring style as the other examples in this repo. |
| Right — *bindings* | All behaviour is registered once with `defineBindings`, threaded into `StoreProvider` via the `bindings` prop, and looked up at render time with `useBoundActions(id, params?)`. |

The columns share one store, so any toggle/delete on either side updates both immediately — same dispatch path, same executor.

## Anatomy

```ts
// src/bindings.ts
export const appBindings = defineBindings({
  'composer.draft': {
    onChange: [['action/save', ['draft'], 'event/target.value']],
  },
  'composer.submit': {
    onClick: (p: { draft: string }) => {
      const id = String(Date.now());
      return [
        ['action/save', ['todos', id], { id, text: p.draft, done: false }],
        ['action/save', ['draft'], ''],
      ];
    },
  },
  'todo-item': {
    onToggle: (p: { id: string }) => [
      ['action/toggle', ['todos', p.id, 'done']],
    ],
    onDelete: (p: { id: string }) => [
      ['action/save', ['todos', p.id], undefined],
    ],
  },
});
```

Components reach for behaviour by id:

```tsx
function BoundTodoView({ todo }: { todo: Todo }) {
  const handlers = useBoundActions('todo-item', { id: todo.id });
  return <TodoView todo={todo} {...handlers} />;
}
```

Static bindings ignore the `params` argument; factory bindings receive it and run at click time (so `Date.now()`, `Math.random()`, or state-derived params are fresh per dispatch).

## Machine-rooted bindings (Phase 2)

The page also includes a wizard panel below the columns. Its single bindings entry expresses behaviour per mode:

```ts
'wizard.controls': {
  machine: 'wizard',
  modes: {
    editing: {
      onPrimary: [['machine/transition', 'wizard', 'reviewing']],
      onCancel: [['action/reset']],
    },
    reviewing: {
      onPrimary: [['machine/transition', 'wizard', 'submitted']],
      onBack: [['machine/transition', 'wizard', 'editing']],
    },
    submitted: { onReset: [['action/reset']] },
  },
}
```

`useBoundActions('wizard.controls')` returns *different handler sets per mode* — `editing` exposes `onPrimary` and `onCancel`, `reviewing` swaps to `onPrimary` and `onBack`, `submitted` exposes `onReset` only. The component conditionally renders whichever buttons exist for the current mode.

See [ADR 0022](../../decisions/0022-machine-rooted-bindings.md) for the design rationale.

## When to reach for either

| | Inline | Bindings |
|---|---|---|
| Colocation of behaviour with markup | ✅ | ❌ (registry lives elsewhere) |
| Centralised audit of every behaviour the app dispatches | ❌ | ✅ |
| AI/codegen rewriting behaviour without touching components | ❌ | ✅ |
| Per-element ergonomics for closures over component state | ✅ | factories carry params, but you opt in |

Both styles route through the same `executeActions` pipeline. No lock-in either direction — components can use both at once.

## Run

```sh
pnpm --filter input-actions-bindings-example dev
```
