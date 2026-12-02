# input-actions

[![npm](https://img.shields.io/npm/v/@input-actions/core)](https://www.npmjs.com/package/@input-actions/core)
[![CI](https://github.com/aeftink/input-actions/actions/workflows/ci.yml/badge.svg)](https://github.com/aeftink/input-actions/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@input-actions/core)](LICENSE)

State management for React where every state change is data, not a callback.

```tsx
<input onChange={actions(['action/save', ['name'], 'event/target.value'])} />
```

The same tuples drive component state, a global store (on Redux, Zustand, Jotai, MobX, thi.ng or a built-in store), async calls with concurrency control, and state machines.

**[Documentation](https://aeftink.github.io/input-actions/)** · [Install](https://aeftink.github.io/input-actions/getting-started/) · [Concepts](https://aeftink.github.io/input-actions/concepts/actions-as-data/) · [Examples](https://aeftink.github.io/input-actions/examples/)

## Install

```sh
npm install @input-actions/core
```

React 18 or 19, Node 20+. The packages are ES modules only; Vite, Next, webpack, Vitest and React Native's Metro load them with no configuration. For React Native, read input with `event/arg` (see [React Native](https://aeftink.github.io/input-actions/guides/react-native/)).

Size, minified and gzipped: about 6–7 kB for a typical app, whether it uses `useLocalActions` or `StoreProvider` with `useStore`, and 10 kB for every export of core. Each adapter adds under 1 kB. CI holds every entry point to a budget.

## 30 seconds

```tsx
import { useLocalActions } from '@input-actions/core';

function SignupForm() {
  const { state, actions } = useLocalActions({ name: '', newsletter: false });

  return (
    <>
      <input
        value={state.name}
        onChange={actions(['action/save', ['name'], 'event/target.value'])}
      />
      <label>
        <input
          type="checkbox"
          checked={state.newsletter}
          onChange={actions(['action/toggle', ['newsletter']])}
        />
        Subscribe
      </label>
      <button onClick={actions(['action/reset'])}>Reset</button>
    </>
  );
}
```

`actions(...)` turns tuples into event handlers. `'event/target.value'` is read from the event when the handler runs, so the tuple stays plain data you can log, batch, test or keep in config.

To share state, wrap the tree in a `StoreProvider` and use the same tuples with `useActions()`. See [Global state](https://aeftink.github.io/input-actions/quickstart/global-state/).

## What else it does

- **Async with concurrency control.** `['action/async', 'search', 'runSearch', 'cancel', query]` runs a handler and tracks it in state. The strategies are `allow`, `prevent`, `cancel`, `queue` and `debounce`.
- **State machines.** Declare modes, allowed transitions, guards, and `onEnter`/`onExit` actions. Changing mode is an action too: `['machine/transition', 'order', 'submitting']`.
- **Bindings.** Move behavior out of JSX into one typed registry. A binding can depend on a machine's mode, so a component renders only the controls valid right now. The [core README](packages/core/README.md#flows-machines-and-bindings) has a full example.
- **Type-checked paths.** `@input-actions/eslint-plugin` checks every action's path against your state type.

## Packages

| Package | |
|---|---|
| [`@input-actions/core`](packages/core/) | Hooks, executor, machines, bindings, and the built-in store. |
| [`@input-actions/redux`](packages/redux/) | Redux Toolkit adapter. |
| [`@input-actions/zustand`](packages/zustand/) | Zustand adapter. |
| [`@input-actions/jotai`](packages/jotai/) | Jotai adapter. |
| [`@input-actions/mobx`](packages/mobx/) | MobX adapter. |
| [`@input-actions/thi-ng`](packages/thi-ng/) | `@thi.ng/atom` adapter, with undo and redo. |
| [`@input-actions/timers`](packages/timers/) | Clock, countdown, expiry and time-ago hooks. |
| [`@input-actions/eslint-plugin`](packages/eslint-plugin/) | Lint rule that checks action paths against your state type. |

Every package releases at the same version.

## Why it exists

Two articles describe the problem and the approach:

- Abhinav Omprakash, [*What makes frontend development tricky*](https://www.abhinavomprakash.com/posts/what-makes-frontend-development-tricky/): the failure modes that motivated the design.
- Christian Johansen, [*Stateless, data-driven UIs*](https://cjohansen.no/stateless-data-driven-uis/): the approach this library implements in TypeScript and React.

Components take data and render. State lives in one place, and every change is a tuple a small executor interprets. [ADR 0020](decisions/0020-design-philosophy-stateless-data-driven-uis.md) has the full rationale, and [`examples/date-form/`](examples/date-form/) rebuilds the articles' validation form.

## Examples

Twelve runnable apps in [`examples/`](examples/), from a [basic form](examples/basic-form/) to a [chat app](examples/chat/) that uses every async strategy, a [checkout wizard](examples/checkout/) driven by a state machine, and a subset of the [Cypress Real World App](examples/RWA/). The [examples page](https://aeftink.github.io/input-actions/examples/) says what each one shows and opens most of them in StackBlitz.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the repo layout, commands and release process. Design decisions are recorded in [`decisions/`](decisions/).

## License

[MIT](LICENSE)
