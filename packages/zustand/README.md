# @input-actions/zustand

Zustand adapter for [`@input-actions/core`](https://github.com/aeftink/input-actions/tree/main/packages/core#readme). It backs your state with a small Zustand store, for apps that already use Zustand or want a minimal backend.

## Install

```sh
npm install @input-actions/core @input-actions/zustand zustand
```

Supports Zustand 4.3 and later, Zustand 5, and React 18 and 19. ES modules only.

## Usage

```tsx
import { StoreProvider } from '@input-actions/core';
import { createZustandStoreSync } from '@input-actions/zustand';

const store = createZustandStoreSync({ count: 0, _async: {} });

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```


Include `_async: {}` in the initial state so async lifecycle metadata has a place to live.

## API

| Export | |
|---|---|
| `createZustandStoreSync(initialState)` | Creates the store. Synchronous, so it works at module scope and during SSR. |
| `createZustandStore(initialState)` | Async version, kept for existing code. Resolves immediately. |
| `ensureZustandLoaded()`, `isZustandAvailable()` | Kept for existing code. Always true. |
| `ZustandAdapter` | The store class. |

## Learn more

- [Zustand adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/zustand.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/global-state)

## License

MIT
