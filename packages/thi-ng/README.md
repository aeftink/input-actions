# @input-actions/thi-ng

thi.ng/atom adapter for [`@input-actions/core`](https://github.com/aeftink/input-actions/tree/main/packages/core#readme). It keeps your state in a `@thi.ng/atom` `Atom`. With `{ history: true }` every dispatch becomes an undoable step, with `undo()`, `redo()`, `canUndo()`, `canRedo()` and `clearHistory()` on the store.

## Install

```sh
npm install @input-actions/core @input-actions/thi-ng @thi.ng/atom
```

Supports @thi.ng/atom 5 and React 18 and 19. ES modules only.

## Usage

```tsx
import { StoreProvider } from '@input-actions/core';
import { createThingStoreSync } from '@input-actions/thi-ng';

const store = createThingStoreSync({ count: 0, _async: {} }, { history: true });

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```

`createThingStoreSync(initialState, options)` takes `history` (`true` or `{ maxLen }`) and `atom` (an existing `Atom` to share).

Include `_async: {}` in the initial state so async lifecycle metadata has a place to live.

## API

| Export | |
|---|---|
| `createThingStoreSync(initialState, options?)` | Creates the store. Synchronous, so it works at module scope and during SSR. |
| `createThingStore(initialState, options?)` | Async version, kept for existing code. Resolves immediately. |
| `ensureThingAtomLoaded()`, `isThingAtomAvailable()` | Kept for existing code. Always true. |
| `ThingAdapter` | The store class. |

## Learn more

- [thi.ng/atom adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/thi-ng.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/thing)

## License

MIT
