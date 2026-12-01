# @input-actions/jotai

Jotai adapter for [`@input-actions/core`](https://github.com/aeftink/input-actions/tree/main/packages/core#readme). It keeps your state in one root atom inside a Jotai store. Pass your own store and the rest of your Jotai atoms, `atomWithStorage` and jotai-devtools share it.

## Install

```sh
npm install @input-actions/core @input-actions/jotai jotai
```

Supports Jotai 2 and React 18 and 19. ES modules only.

## Usage

```tsx
import { StoreProvider } from '@input-actions/core';
import { createJotaiStoreSync } from '@input-actions/jotai';

const store = createJotaiStoreSync({ count: 0, _async: {} });

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```

`createJotaiStoreSync(initialState, { store })` takes an existing Jotai store to share.

Include `_async: {}` in the initial state so async lifecycle metadata has a place to live.

## API

| Export | |
|---|---|
| `createJotaiStoreSync(initialState, options?)` | Creates the store. Synchronous, so it works at module scope and during SSR. |
| `createJotaiStore(initialState, options?)` | Async version, kept for existing code. Resolves immediately. |
| `ensureJotaiLoaded()`, `isJotaiAvailable()` | Kept for existing code. Always true. |
| `JotaiAdapter` | The store class. |

## Learn more

- [Jotai adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/jotai.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/jotai)

## License

MIT
