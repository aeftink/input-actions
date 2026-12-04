# Date form

The validation example from two influential articles, rebuilt with `input-actions`:

- Abhinav Omprakash, *[What makes frontend development tricky](https://www.abhinavomprakash.com/posts/what-makes-frontend-development-tricky/)* — walks through building this exact form and shows the spiral of complexity: component-local state, callback cascades (`on-error` / `on-error-resolved`), prop drilling, ad-hoc state synchronization, then global state, then a Re-frame-style subscription system, then a continuation-passing hack for cross-field validation. The arc that motivates this library.

- Christian Johansen, *[Stateless, data-driven UIs](https://cjohansen.no/stateless-data-driven-uis/)* — Christian's response to Abhinav's article. Solves the same problem in ClojureScript with a single global atom, action tuples as data, and a pure `prepare-ui-data` function that translates business state into UI props. Components are visual building blocks that take data and render.

This example is the TypeScript-React translation of Christian's solution. Same shape, same patterns, same lines-of-machinery count.

## What this example shows

- **State lives in one place.** A single `useLocalActions(initialState)` call. No component-local `useState`. No refs. No closures over `errors`. No `add-watch`. The state tree visible in the "Inspect state" panel is the whole truth.
- **Components are pure visual building blocks.** `DateField`, `DateRangeField`, `SubmitButton` take props and render. They contain no validation rules, no error-state logic, no decisions about when to dispatch. They emit data (action arrays via the `execute` prop) and render data (label, value, message, error flag).
- **Pure derivation from state to UI props.** `prepareUIData(state)` is one pure function that produces every component's props. Everything interesting — validation, the `validating?` flag pattern, the cross-field range error, the button's enabled state — lives here, easy to read in one file, easy to test in isolation.
- **Actions are data.** Every state change is a tuple: `['action/save', ['date', 'value'], 'event/target.value']`. The component receives action arrays as props and dispatches them via a generic `execute` function. The component never builds an action; it forwards the data it was given.

## What's in `prepare.ts`

The article's `prepare-ui-data` pattern, in TypeScript:

```ts
prepareDateField(state, path, label)   // → { value, placeholder, message?, error?, inputActions, blurActions }
prepareDateRange(state)                // → { from, to, message?, error? }
prepareButton(state)                   // → { text, enabled, clickActions }
prepareUIData(state)                   // → { date, range, button, lastSubmission }
```

All pure functions. Trivially testable:

```ts
import { prepareDateField } from './prepare';

test('blurring an invalid field shows an error', () => {
  const state = { date: { value: '2023', validating: true }, /* ... */ };
  const props = prepareDateField(state, ['date'], 'Date');
  expect(props.error).toBe(true);
  expect(props.message).toBe('Incorrect date format — use YYYY-MM-DD');
});
```

No mocks. No rendering. No fake timers. Just `(state, ...) → props`.

## The `validating?` flag pattern

Translated from Christian's article: don't show validation errors while the user is still typing — only after they blur. Once an error is shown, it disappears the moment the user fixes the input; it doesn't come back until the next blur.

This is implemented as a **data property on the state**, not as logic in the component:

```ts
date: { value: '', validating: false }
```

The transitions:

- **Type**: save the new value (always). If currently validating, also turn validating off (errors disappear as you fix them).
- **Blur**: if there's a value and we're not already validating, turn validating on (errors appear if invalid).

Both transitions are described as action arrays returned by `prepareDateField`. The component dispatches them on `onInput` / `onBlur`. The component doesn't know what they do.

## Cross-field validation

The article that started this thread (Abhinav's) hits its lowest point trying to validate the date range — start must be before end. Their attempt ends with a continuation-passing-style hack that walks the hiccup tree returned by the child field.

Here, it's three lines in `prepareDateRange`:

```ts
const rangeViolation =
  bothValid && bothNonEmpty && !isValidRange(from.value, to.value);

if (rangeViolation) {
  return { from: { ...from, error: true }, to: { ...to, error: true }, message: 'End date must be after start date', error: true };
}
```

Both legs' `error` flag get layered on top; a single message appears below them; no component-level coordination, no callback cascade.

## Run

```sh
pnpm install                                       # from workspace root
pnpm --filter input-actions-date-form-example dev  # opens http://localhost:3007
```

## Files

| File | Role |
|---|---|
| `src/state.ts` | The state shape — the entire truth about the app |
| `src/validation.ts` | Pure predicate functions |
| `src/prepare.ts` | `state → UI props` — the article's `prepare-ui-data`, in TypeScript |
| `src/App.tsx` | Composition: state, derive, render |
| `src/components/{DateField,DateRangeField,SubmitButton}.tsx` | Pure visual components — no logic |

## Counting lines

The whole app (excluding CSS and HTML scaffolding):

- `state.ts`: ~25 lines
- `validation.ts`: ~17 lines
- `prepare.ts`: ~140 lines (mostly JSDoc and prop shapes)
- `App.tsx`: ~45 lines (mostly comments)
- Three components: ~40 lines combined

Christian's article reports a 30-line core namespace plus pure functions and generic UI components. Translated to TypeScript-React, the same ratio holds.
