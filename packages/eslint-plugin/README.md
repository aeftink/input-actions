# @input-actions/eslint-plugin

Type-aware lint rules for [input-actions](https://github.com/aeftink/input-actions#readme). One rule today:
**`input-actions/valid-paths`** checks every action path against your app's
state type, using the TypeScript type checker.

```ts
['action/save', ['draft', 'amont'], '1']
//                         ^^^^^^^ Path segment 'amont' does not exist on type '{ mode: …; amount: string; … }' (at draft)
['action/save', ['draft', 'amount'], 5]
//                                   ^ Value of type '5' is not assignable to 'string' at path draft.amount
['action/toggle', ['draft', 'note']]
//                ^^^^^^^^^^^^^^^^^ action/toggle targets 'string' at draft.note — expected a boolean
```

## Why a lint rule and not a type?

Actions are plain data. That keeps them serialisable and easy to compose,
but `tsc` can't tell that `['draft', 'amont']` is a typo. You can make the
`Action` type generic over your state, so it lists every valid path, but that
costs a lot: the work grows with the **size of your state type**, and every
action array gets checked against a union of every path, on every keystroke.

This rule instead walks **only the paths you actually wrote**, one segment
at a time, using the type checker. On the RWA example the rule takes about
10ms whether the state type is the real one or 10× larger. Enumerating every
path in the type system added 0.06s to a full type check on the real state
and 0.5s on the 10× one. Numbers and rationale are in
[ADR 0024](https://github.com/aeftink/input-actions/blob/main/decisions/0024-path-checking-via-lint-rule.md).

## Setup

Requires ESLint 9 (flat config), TypeScript ≥ 5.4, and `@typescript-eslint/parser`.

```sh
pnpm add -D @input-actions/eslint-plugin @typescript-eslint/parser eslint
```

```js
// eslint.config.mjs
import tsParser from '@typescript-eslint/parser';
import inputActions from '@input-actions/eslint-plugin';

export default [
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        projectService: true, // type information is required
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: { 'input-actions': inputActions },
    rules: {
      'input-actions/valid-paths': [
        'error',
        { stateType: 'AppState', typeFile: 'src/types.ts' },
      ],
    },
  },
];
```

If you already use oxlint or another linter, run this alongside it. Oxlint
can't run custom type-aware rules.

### Options

| Option | Description |
|---|---|
| `stateType` | Name of the **exported** root state type or interface. Default `AppState`. |
| `typeFile` | Path to the file that exports it, relative to the project root (e.g. `lib/types.ts`). It's matched against the end of the file path on whole path segments, so `lib/types.ts` won't match `otherlib/types.ts`. |

If the type can't be found, the rule reports `stateTypeNotFound` **once per
file** instead of failing silently.

## What's checked

The rule checks tuple literals (`['action/save', path, value]`), including
ones nested in `onSuccess` / `onError` / `onEnter` lists. It also checks calls
to core's helpers (`save`, `toggle`, `increment`, `decrement`, `push`,
`remove`, `del`, `merge`, `reset`) when they're imported from
`@input-actions/core`.

| Action | Check |
|---|---|
| all path actions | every segment exists on the type |
| `save` | value is assignable to the path's type |
| `push` / `remove` | item is assignable to the array's element type |
| `merge` | each key exists on the target, and its value is assignable |
| `toggle` | target is a boolean |
| `increment` / `decrement` | target is a number |
| `delete` / `reset` | existence only |

**Path segments:**

- A **literal segment** (`'draft'`) must be a property of the current type,
  or the type must have an index signature (`Record<string, T>`, arrays).
- A **dynamic segment** whose type is a union of string literals (e.g. a
  `FeedTab` variable used on a `Record<FeedTab, T>`) is checked once for
  each literal.
- Any **other dynamic segment** (`string`, `number`) requires an index
  signature on the current type.
- An `any` / `unknown` type stops the check for the rest of the path.

## Not checked

These are skipped silently. The rule checks what it can see statically and
doesn't guess.

- A path held in a variable (`const p = ['a']; ['action/save', p, v]`), or a path built with a spread.
- Spread members and computed keys in a `merge` object.
- `event/…` placeholders in a value slot. They're resolved when the action is dispatched.
- Machine names and modes (`['machine/transition', 'draft', 'bogus']`).
- Helpers imported under a namespace (`import * as IA`), or from anywhere other than `@input-actions/core`.

## Cost

Type-aware linting loads your TypeScript program once per run. On the RWA
example a full run takes about 1 second, almost all of it loading the
program, which any type-aware lint pays. The rule's own time doesn't depend
on how big your state type is. Running it in CI and before commits is the
recommended setup. It works in the editor through the ESLint extension too.
