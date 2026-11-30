# @input-actions/mobx

MobX adapter for [`@input-actions/core`](https://github.com/aeftink/input-actions/tree/main/packages/core#readme). It keeps your state in a MobX `observable.box`. `store.getBox()` hands you that observable, so `autorun`, `reaction`, `computed` and mobx-react `observer` react to the same state your components read.

## Install

```sh
npm install @input-actions/core @input-actions/mobx mobx
```

Supports MobX 6 and React 18 and 19. ES modules only.

## Usage

```tsx
import { StoreProvider } from '@input-actions/core';
import { createMobxStore } from '@input-actions/mobx';

const store = await createMobxStore({ count: 0, _async: {} });

export function Root() {
  return (
    <StoreProvider store={store}>
      <App />
    </StoreProvider>
  );
}
```

The adapter loads `mobx` with a dynamic import, so creating the store is async. To create it synchronously, `await ensureMobxLoaded()` first, then call `createMobxStoreSync(...)`.

`createMobxStore(initialState, { box })` takes an existing `observable.box` to share. Type the store as `MobxAdapter<State>` to reach `getBox()` without a cast.

Include `_async: {}` in the initial state so async lifecycle metadata has a place to live.

## API

| Export | |
|---|---|
| `createMobxStore(initialState, options?)` | Loads MobX and creates the store. |
| `createMobxStoreSync(initialState, options?)` | Creates the store. Throws if `ensureMobxLoaded()` hasn't resolved yet. |
| `ensureMobxLoaded()`, `isMobxAvailable()` | Load, or check for, MobX. |
| `MobxAdapter` | The store class. |

## Learn more

- [MobX adapter guide](https://github.com/aeftink/input-actions/blob/main/docs/src/content/docs/adapters/mobx.mdx)
- [Example app](https://github.com/aeftink/input-actions/blob/main/examples/mobx)

## License

MIT
