# Input Actions

A lightweight, stateless, data-driven form management library for React with declarative actions.

## Features

- **🎯 Declarative Actions** - Describe what should happen, not how
- **⚡ Store Agnostic** - Works with Redux, Zustand, or simple local state
- **🔄 Identical Syntax** - Same action API for local and global state
- **🚀 Zero Dependencies** - Core library has no external dependencies
- **📝 TypeScript First** - Full type safety and excellent DX
- **🛡️ Async Concurrency Control** - Prevent, cancel, debounce, and queue async operations
- **🎨 Pure Components** - Keep components stateless and purely visual

## Quick Start

```bash
npm install input-actions
```

### Local State Example

```tsx
import { useLocalActions } from 'input-actions';

function MyForm() {
  const { state, executeActions, isLoading } = useLocalActions({
    username: '',
    email: ''
  });

  return (
    <form>
      <input
        value={state.username}
        onInput={(e) => executeActions([
          ['action/save', ['username'], 'event/target.value']
        ], e)}
      />

      <input
        value={state.email}
        onInput={(e) => executeActions([
          ['action/save', ['email'], 'event/target.value']
        ], e)}
      />

      <button
        onClick={() => executeActions([
          ['action/reset']
        ])}
      >
        Reset
      </button>
    </form>
  );
}
```

### Global State Example

```tsx
import { StoreProvider, useStore, useDispatch, createSimpleStore } from 'input-actions';

const store = createSimpleStore({ count: 0 });

function App() {
  return (
    <StoreProvider store={store}>
      <Counter />
    </StoreProvider>
  );
}

function Counter() {
  const state = useStore();
  const dispatch = useDispatch();

  return (
    <div>
      <span>Count: {state.count}</span>
      <button
        onClick={() => executeActions([
          ['action/increment', ['count'], 1]
        ], dispatch)}
      >
        +
      </button>
    </div>
  );
}
```

## Core Concepts

### Actions as Data

Instead of callback functions, you declare actions as data structures:

```tsx
// Traditional approach
<input onChange={(e) => setUsername(e.target.value)} />

// Stateless Actions approach
<input onInput={[['action/save', ['username'], 'event/target.value']]} />
```

### Store Agnostic Architecture

The same action syntax works with any state backend:

```tsx
// Local state
const { executeActions } = useLocalActions(initialState);

// Global state (Redux, Zustand, or Simple)
const dispatch = useDispatch();

// IDENTICAL action syntax for both:
executeActions([
  ['action/save', ['field'], 'event/target.value'],
  ['action/async-prevent', 'submit', 'submitHandler', formData]
], event);
```

## Available Actions

### Basic Actions

```tsx
// Save a value at a path
['action/save', ['user', 'name'], 'John']

// Toggle a boolean
['action/toggle', ['settings', 'darkMode']]

// Increment/decrement numbers
['action/increment', ['counter'], 1]
['action/decrement', ['counter'], 1]

// Array operations
['action/push', ['todos'], newTodo]
['action/remove', ['todos'], todoToRemove]

// Object operations
['action/merge', ['user'], { age: 30 }]

// Reset values
['action/reset', ['form']] // Reset specific path
['action/reset'] // Reset entire state

// Batch multiple actions
['action/batch', [
  ['action/save', ['field1'], 'value1'],
  ['action/save', ['field2'], 'value2']
]]
```

### Async Actions with Concurrency Control

```tsx
// Prevent duplicate submissions
['action/async-prevent', 'submit-form', 'submitHandler', formData]

// Cancel previous requests (search autocomplete)
['action/async-cancel', 'search', 'searchAPI', query]

// Debounce rapid requests (auto-save)
['action/async-debounce', 'auto-save', 'saveHandler', 300, data]

// Queue sequential operations
['action/async-queue', 'save-doc', 'saveDocument', document]

// Allow parallel operations (default)
['action/async', 'load-data', 'loadHandler', 'allow', params]
```

## Store Adapters

### Simple Store (No Dependencies)

```tsx
import { createSimpleStore } from 'input-actions';

const store = createSimpleStore({ count: 0 });
```

### Redux Store (Optional)

```bash
npm install @reduxjs/toolkit
```

```tsx
import { createReduxStore } from 'input-actions';

const store = createReduxStore({ count: 0 });
```

### Zustand Store (Optional)

```bash
npm install zustand
```

```tsx
import { createZustandStore } from 'input-actions';

const store = createZustandStore({ count: 0 });
```

## Advanced Examples

### Form with Validation

```tsx
import { useLocalActions, validators } from 'input-actions';

function RegistrationForm() {
  const asyncHandlers = {
    validateEmail: async (email: string) => {
      const response = await fetch(`/api/validate-email/${email}`);
      return response.json();
    },

    submitForm: async (formData: any) => {
      const response = await fetch('/api/register', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      return response.json();
    }
  };

  const { state, executeActions, isLoading, hasError, getError } = useLocalActions({
    email: '',
    password: '',
    confirmPassword: ''
  }, asyncHandlers);

  return (
    <form>
      <input
        type="email"
        value={state.email}
        onInput={(e) => executeActions([
          ['action/save', ['email'], 'event/target.value']
        ], e)}
        onBlur={(e) => executeActions([
          ['action/async-debounce', 'validate-email', 'validateEmail', 500, 'event/target.value']
        ], e)}
      />
      {isLoading('validate-email') && <span>Validating...</span>}
      {hasError('validate-email') && <span>{getError('validate-email')}</span>}

      <input
        type="password"
        value={state.password}
        onInput={(e) => executeActions([
          ['action/save', ['password'], 'event/target.value']
        ], e)}
      />

      <button
        type="submit"
        disabled={isLoading('submit')}
        onClick={(e) => executeActions([
          'event/preventDefault',
          ['action/async-prevent', 'submit', 'submitForm', state]
        ], e)}
      >
        {isLoading('submit') ? 'Submitting...' : 'Submit'}
      </button>
    </form>
  );
}
```

### Migration from Local to Global

```tsx
// Start with local state
function MyComponent() {
  const { state, executeActions } = useLocalActions(initialState);

  return (
    <input
      value={state.username}
      onInput={(e) => executeActions([
        ['action/save', ['username'], 'event/target.value']
      ], e)}
    />
  );
}

// Later, migrate to global state - SAME ACTIONS!
function MyComponent() {
  const state = useStore();
  const dispatch = useDispatch();

  return (
    <input
      value={state.username}
      onInput={(e) => executeActions([
        ['action/save', ['username'], 'event/target.value'] // IDENTICAL!
      ], dispatch, e)}
    />
  );
}
```

## Action Helpers

For better readability, use action helper functions:

```tsx
import { save, toggle, asyncPrevent, batch } from 'input-actions';

// Instead of arrays, use helper functions
<input onInput={save(['username'], 'event/target.value')} />
<input onChange={toggle(['darkMode'])} />

<form onSubmit={batch([
  'event/preventDefault',
  asyncPrevent('submit', 'submitHandler', formData)
])} />
```

## Event Placeholders

Declarative event data extraction:

- `'event/target.value'` - Input value
- `'event/target.checked'` - Checkbox state
- `'event/target.files'` - File input files
- `'event/key'` - Keyboard key
- `'event/clientX'` / `'event/clientY'` - Mouse coordinates
- `'event/preventDefault'` - Prevent default behavior
- `'event/stopPropagation'` - Stop event bubbling

## When to Use Local vs Global

### Use Local State When:
- Simple components (< 5 fields)
- UI preferences/settings
- Isolated widgets
- No cross-component sharing needed

### Use Global State When:
- Complex business logic
- Cross-component state sharing
- Multi-step forms
- Data persistence needed

## TypeScript Support

Full TypeScript support with type-safe actions:

```tsx
import { Action, useLocalActions } from 'input-actions';

interface FormState {
  username: string;
  email: string;
}

const { state, executeActions } = useLocalActions<FormState>({
  username: '',
  email: ''
});

// Type-safe actions
const actions: Action[] = [
  ['action/save', ['username'], 'John'], // ✅ Type safe
  ['action/save', ['invalidField'], 'value'] // ❌ TypeScript error
];
```

## License

MIT

## Contributing

Contributions welcome! Please read our contributing guide and submit pull requests to our GitHub repository.
