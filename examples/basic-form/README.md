# Basic Form Example

This example demonstrates the core features of `input-actions` using **local state only**. Perfect for simple forms and isolated components that don't need global state management.

## Features Demonstrated

### ✅ **Local State Management**
- Uses `useLocalActions` hook for component-local state
- No global store setup required
- Zero external dependencies beyond React

### 🎯 **Declarative Actions**
- All form interactions use declarative action syntax
- Event placeholders like `'event/target.value'`
- Consistent action patterns throughout

### ⚡ **Async Operations with Concurrency Control**
- **Prevent**: Form submission that prevents double-clicks
- **Debounce**: Auto-save that waits for user to stop typing
- **Cancel**: Email validation that cancels previous requests

### 🔧 **Action Types**
- **`action/save`** - Update form field values
- **`action/toggle`** - Toggle checkbox states
- **`action/increment/decrement`** - Counter operations
- **`action/push/remove`** - Array manipulation (tags)
- **`action/batch`** - Execute multiple actions atomically
- **`action/reset`** - Clear form data

## Running the Example

```bash
# From the basic-form directory
npm install
npm run dev
```

The app will open at [http://localhost:3000](http://localhost:3000)

## Available Scripts

- `npm run dev` - Start the development server with Vite
- `npm run build` - Build for production
- `npm run preview` - Preview the production build
- `npm run lint` - Run ESLint

## Key Code Examples

### Basic Form Field
```tsx
<input
  value={state.username}
  onInput={(e) => executeActions([
    ['action/save', ['username'], 'event/target.value']
  ], e)}
/>
```

### Email Validation with Async
```tsx
<input
  type="email"
  value={state.email}
  onBlur={(e) => executeActions([
    ['action/async-prevent', 'validate-email', 'validateEmail', 'event/target.value']
  ], e)}
/>
```

### Form Submission with Prevention
```tsx
<button
  onClick={(e) => executeActions([
    'event/preventDefault',
    ['action/async-prevent', 'submit', 'submitForm', formData]
  ], e)}
>
  Submit
</button>
```

### Auto-save with Debouncing
```tsx
<input
  onInput={(e) => executeActions([
    ['action/save', ['username'], 'event/target.value'],
    ['action/async-debounce', 'auto-save', 'autoSave', 1000, state]
  ], e)}
/>
```

### Counter Operations
```tsx
<button
  onClick={() => executeActions([
    ['action/increment', ['clickCount'], 1]
  ])}
>
  +1
</button>
```

### Array Management (Tags)
```tsx
<button
  onClick={() => executeActions([
    ['action/batch', [
      ['action/push', ['tags'], state.currentTag.trim()],
      ['action/save', ['currentTag'], '']
    ]]
  ])}
>
  Add Tag
</button>
```

## Async Handlers

```tsx
const asyncHandlers = {
  validateEmail: async (email: string) => {
    await new Promise(resolve => setTimeout(resolve, 1000));
    if (!email.includes('@')) {
      throw new Error('Invalid email format');
    }
    return { valid: true };
  },

  submitForm: async (formData: any) => {
    await new Promise(resolve => setTimeout(resolve, 2000));
    return { success: true, id: Math.random().toString(36).substr(2, 9) };
  },

  autoSave: async (data: any) => {
    await new Promise(resolve => setTimeout(resolve, 500));
    localStorage.setItem('form-draft', JSON.stringify(data));
    return { saved: true, timestamp: Date.now() };
  }
};
```

## Migration from Create React App

This example has been migrated from Create React App to Vite for:

- **⚡ Faster development** - Instant server start and lightning-fast HMR
- **📦 Smaller bundle** - Better tree-shaking and optimized builds
- **🔧 Simpler config** - Less boilerplate and easier customization
- **🚀 Modern tooling** - Native ES modules and better TypeScript support

## When to Use This Pattern

✅ **Good for:**
- Simple forms (< 10 fields)
- Isolated components
- UI preferences/settings
- Prototyping
- Components that don't need to share state

❌ **Consider global state when:**
- Complex business logic
- Cross-component state sharing
- Multi-step forms
- Data persistence requirements

## Next Steps

1. **Explore Global State**: Check out the `global-state` example
2. **See Migration**: Look at `migration-example` for upgrading patterns
3. **Production Use**: This pattern scales well for many real-world forms
