# @input-actions/redux

Redux Toolkit adapter for [`@input-actions/core`](https://github.com/aeftink/input-actions/tree/main/packages/core#readme). It backs your state with an RTK store. Every dispatch reaches Redux as one action type with the original tuple as its payload, so Redux DevTools shows exactly what changed, step by step.

## Install

```sh
npm install @input-actions/core @input-actions/redux @reduxjs/toolkit
```

Supports Redux Toolkit 1.9 and 2, and React 18 and 19. ES modules only.

## Usage

```tsx
import { StoreProvider } from '@input-actions/core';
import { createReduxStoreSync } from '@input-actions/redux';

const store = createReduxStoreSync({
  user: { name: '' },
  count: 0,
  _async: {},
});

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```

Include `_async: {}` in the initial state. RTK doesn't add keys on its own, and async lifecycle metadata lives there.

## API

| Export | |
|---|---|
| `createReduxStoreSync(initialState)` | Creates the store. Synchronous, so it works at module scope and during SSR. |
| `ReduxAdapter` | The store class, if you need to extend it. |
| `createReduxStore(initialState)` | Async version, kept for existing code. Resolves immediately. |
| `ensureReduxToolkitLoaded()`, `isReduxToolkitAvailable()` | Kept for existing code. Always true. |

DevTools are enabled outside production. Async actions and machine actions run in `StoreProvider`'s executor and reach Redux as ordinary sync updates.

## Learn more

- [Redux adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/redux.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/redux)

## License

MIT
