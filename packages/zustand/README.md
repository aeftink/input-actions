# @input-actions/zustand

Zustand adapter for [`@input-actions/core`](https://github.com/aeftink/input-actions/tree/main/packages/core#readme). It backs your state with a small Zustand store, for apps that already use Zustand or want a minimal backend.

## Install

```sh
npm install @input-actions/core @input-actions/zustand zustand
```

Supports Zustand 4 and React 18 and 19. ES modules only.

## Usage

```tsx
import { StoreProvider } from '@input-actions/core';
import { createZustandStore } from '@input-actions/zustand';

const store = await createZustandStore({ count: 0, _async: {} });

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```

The adapter loads `zustand` with a dynamic import, so creating the store is async. To create it synchronously, `await ensureZustandLoaded()` first, then call `createZustandStoreSync(...)`.


Include `_async: {}` in the initial state so async lifecycle metadata has a place to live.

## API

| Export | |
|---|---|
| `createZustandStore(initialState)` | Loads Zustand and creates the store. |
| `createZustandStoreSync(initialState)` | Creates the store. Throws if `ensureZustandLoaded()` hasn't resolved yet. |
| `ensureZustandLoaded()`, `isZustandAvailable()` | Load, or check for, Zustand. |
| `ZustandAdapter` | The store class. |

## Learn more

- [Zustand adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/zustand.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/global-state)

## License

MIT
