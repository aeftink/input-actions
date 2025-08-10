# Global State Example

This example demonstrates the power of `input-actions` with **global state management**. It shows how the same declarative action syntax works seamlessly across different state management backends.

## Features Demonstrated

### 🏪 **Multiple Store Backends**
- **Simple Store**: Zero dependencies, pure JavaScript
- **Redux Store**: Redux Toolkit integration with DevTools
- **Zustand Store**: Modern, lightweight state management
- **Hot-swappable**: Switch backends while preserving state!

### 🎯 **Identical Action Syntax**
- Same action syntax across all store backends
- Seamless migration between local and global state
- No vendor lock-in - choose the best backend for your needs

### 🔧 **Complex State Operations**
- **User Profile**: Nested object updates and form management
- **Shopping Cart**: Array operations with calculations
- **Todo List**: Filtering, bulk operations, and state management

### 📊 **Live State Inspection**
- Real-time state visualization
- Interactive state tree explorer
- Statistics and metrics display

## Running the Example

```bash
# From the global-state directory
npm install
npm run dev
```

The app will open at [http://localhost:3001](http://localhost:3001)

## Available Scripts

- `npm run dev` - Start the development server with Vite
- `npm run build` - Build for production
- `npm run preview` - Preview the production build
- `npm run lint` - Run ESLint

## Store Backends Comparison

| Feature | Simple Store | Redux Store | Zustand Store |
|---------|-------------|-------------|---------------|
| **Bundle Size** | Smallest | Largest | Medium |
| **Dependencies** | Zero | Redux Toolkit | Zustand only |
| **DevTools** | ❌ | ✅ | ✅ |
| **Middleware** | ❌ | ✅ | ✅ |
| **Performance** | Fastest | Good | Excellent |
| **Learning Curve** | Easiest | Steeper | Moderate |

## Key Code Examples

### Store Creation and Switching
```tsx
// All stores use identical initialization
const store1 = createSimpleStore(initialState);
const store2 = createReduxStore(initialState);
const store3 = createZustandStore(initialState);

// Switch backends while preserving state
const currentState = oldStore.getState();
const newStore = createReduxStore(currentState);
```

### Identical Actions Across Stores
```tsx
// This works with ANY store backend!
const updateProfile = () => executeActions([
  ['action/save', ['user', 'name'], 'John Doe'],
  ['action/toggle', ['user', 'preferences', 'notifications']],
  ['action/increment', ['user', 'loginCount'], 1]
], dispatch);
```

### Complex Nested Updates
```tsx
// Update deeply nested preferences
<select
  value={state.user.preferences.theme}
  onChange={(e) => executeActions([
    ['action/save', ['user', 'preferences', 'theme'], 'event/target.value']
  ], dispatch, e)}
>
```

### Shopping Cart Operations
```tsx
// Add item to cart with quantity management
const addToCart = (product) => {
  const existingItem = cart.items.find(item => item.id === product.id);

  if (existingItem) {
    // Increment existing item
    executeActions([
      ['action/save', ['cart', 'items'],
        cart.items.map(item =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      ]
    ], dispatch);
  } else {
    // Add new item
    executeActions([
      ['action/push', ['cart', 'items'], { ...product, quantity: 1 }]
    ], dispatch);
  }
};
```

### Todo Management with Filtering
```tsx
// Toggle todo completion
const toggleTodo = (todoId) => executeActions([
  ['action/save', ['todos', 'items'],
    todos.items.map(todo =>
      todo.id === todoId
        ? { ...todo, completed: !todo.completed }
        : todo
    )
  ]
], dispatch);

// Batch operations
const markAllComplete = () => executeActions([
  ['action/save', ['todos', 'items'],
    todos.items.map(todo => ({ ...todo, completed: true }))
  ]
], dispatch);
```

### State Reset Operations
```tsx
// Reset specific sections
const resetProfile = () => executeActions([
  ['action/save', ['user'], initialState.user]
], dispatch);

// Batch reset multiple sections
const resetAll = () => executeActions([
  ['action/batch', [
    ['action/save', ['user'], initialState.user],
    ['action/save', ['cart', 'items'], []],
    ['action/save', ['todos', 'items'], []]
  ]]
], dispatch);
```

## Architecture Benefits

### 🔄 **Easy Migration Path**
1. Start with local state using `useLocalActions`
2. Extract to global state when needed
3. Same action syntax - zero refactoring!

### 🎯 **Store Agnostic Design**
- Actions are pure data - no vendor lock-in
- Switch backends without changing components
- Test with simple store, deploy with Redux

### 📈 **Scalability**
- Add new state slices easily
- Consistent patterns across the app
- Type-safe with TypeScript

## Migration from Create React App

This example has been migrated from Create React App to Vite for:

- **⚡ Faster development** - Instant server start and lightning-fast HMR
- **📦 Smaller bundle** - Better tree-shaking and optimized builds
- **🔧 Simpler config** - Less boilerplate and easier customization
- **🚀 Modern tooling** - Native ES modules and better TypeScript support

## When to Use Global State

✅ **Good for:**
- Multi-component data sharing
- Complex business logic
- Cross-page state persistence
- Real-time data synchronization
- Large applications (>20 components)

❌ **Consider local state when:**
- Simple, isolated components
- UI-only state (modals, toggles)
- Temporary form data
- Component-specific preferences

## Next Steps

1. **Try Store Switching**: Change backends and see state preservation
2. **Inspect State**: Use the built-in state inspector
3. **Add Features**: Extend with your own state slices
4. **Production Deploy**: Choose the best backend for your needs
