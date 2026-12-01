# Redux example

A small project manager on `@input-actions/redux`. The app's state lives in a Redux Toolkit store, so every action tuple shows up in the Redux DevTools browser extension, but components never touch Redux directly. They dispatch the same tuples they would against any other store.

## What it shows

- **Redux as the backing store.** `createReduxStore(initialState)` in `src/store/index.ts` builds a Redux Toolkit store. `StoreProvider` takes it like any other adapter.
- **Every action in Redux DevTools.** Each tuple reaches Redux as one `inputActions/executeAction` action whose payload is the tuple, so the DevTools log reads like the app's own action list. An `action/batch` arrives as a single Redux action.
- **Narrow subscriptions.** Each component selects only the slice it reads with `useStore(selector)`. The DevTools tab's counters each subscribe to one number, so adding a project doesn't re-render the task count.
- **Nested updates and batches.** The dashboard's "Update Profile" bumps a counter, stamps the login time and pushes a notification as one batch.
- **Arrays of records.** The Projects tab creates, searches, sorts, bulk-updates and deletes projects with `action/push`, `action/save` and `action/batch`.
- **Actions as data.** The DevTools tab runs actions typed in as JSON, which works because an action is just a tuple.

## Run it

From the repository root:

```sh
pnpm install
pnpm --filter input-actions-redux-example dev
```

Open the browser's Redux DevTools extension to watch the actions arrive.

## Tabs

| Tab | What to try |
|---|---|
| Dashboard | Edit the profile, click **Update Profile**, use the quick actions, mark notifications read. |
| Projects | Create sample projects, search and sort them, change status and progress, delete one. |
| DevTools | Fire the test actions, or paste a JSON action such as `["action/increment", ["user", "stats", "loginCount"], 1]`. |

The state inspector below each tab shows the whole Redux state as it changes.

## Tests

```sh
pnpm --filter input-actions-redux-example test
```

`src/App.test.tsx` renders the app, drives each tab, and checks both the Redux state and what reaches the DevTools hook.
