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
import { createJotaiStore } from '@input-actions/jotai';

const store = await createJotaiStore({ count: 0, _async: {} });

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```

The adapter loads `jotai` with a dynamic import, so creating the store is async. To create it synchronously, `await ensureJotaiLoaded()` first, then call `createJotaiStoreSync(...)`.

`createJotaiStore(initialState, { store })` takes an existing Jotai store to share.

Include `_async: {}` in the initial state so async lifecycle metadata has a place to live.

## API

| Export | |
|---|---|
| `createJotaiStore(initialState, options?)` | Loads Jotai and creates the store. |
| `createJotaiStoreSync(initialState, options?)` | Creates the store. Throws if `ensureJotaiLoaded()` hasn't resolved yet. |
| `ensureJotaiLoaded()`, `isJotaiAvailable()` | Load, or check for, Jotai. |
| `JotaiAdapter` | The store class. |

## Learn more

- [Jotai adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/jotai.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/jotai)

## License

MIT
