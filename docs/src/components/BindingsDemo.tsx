import {
  createSimpleStore,
  defineBindings,
  StoreProvider,
  useBoundActions,
  useStore,
} from '@input-actions/core';
import './demo.css';

interface AppState {
  count: number;
  todos: Record<string, { id: string; text: string; done: boolean }>;
}

const store = createSimpleStore<AppState>({
  count: 0,
  todos: {
    a: { id: 'a', text: 'Ship docs site', done: true },
    b: { id: 'b', text: 'Wire bindings quickstart', done: false },
    c: { id: 'c', text: 'Drink coffee', done: false },
  },
});

// All behaviour for this island registered up-front. Components below
// reference these by id with `useBoundActions` and never construct action
// tuples inline.
const bindings = defineBindings({
  // Static binding — no params, just an action list.
  counter: {
    onIncrement: [['action/increment', ['count']]],
    onDecrement: [['action/decrement', ['count']]],
    onReset: [['action/save', ['count'], 0]],
  },
  // Factory binding — receives per-instance params at click time.
  'todo-item': {
    onToggle: (p: { id: string }) => [
      ['action/toggle', ['todos', p.id, 'done']],
    ],
  },
});

export default function BindingsDemo() {
  return (
    <StoreProvider store={store} bindings={bindings}>
      <div className="ia-demo">
        <div className="ia-demo__panels">
          <CounterPanel />
          <TodoPanel />
        </div>
      </div>
    </StoreProvider>
  );
}

function CounterPanel() {
  const count = useStore<AppState, number>((s) => s.count);
  // Spread the bound handler set directly. No prop drilling, no action
  // tuples in this component's source.
  const handlers = useBoundActions('counter');
  return (
    <div className="ia-demo__panel">
      <p className="ia-demo__panel-label">Counter (static binding)</p>
      <p className="ia-demo__value">{count}</p>
      <div className="ia-demo__row">
        <button
          type="button"
          className="ia-demo__button"
          onClick={() => handlers.onDecrement?.()}
        >
          −
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={() => handlers.onIncrement?.()}
        >
          +
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={() => handlers.onReset?.()}
        >
          Reset
        </button>
      </div>
    </div>
  );
}

function TodoPanel() {
  const todos = useStore<
    AppState,
    AppState['todos'][keyof AppState['todos']][]
  >((s) => Object.values(s.todos));
  return (
    <div className="ia-demo__panel">
      <p className="ia-demo__panel-label">Todos (factory binding)</p>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {todos.map((todo) => (
          <TodoRow key={todo.id} todo={todo} />
        ))}
      </ul>
    </div>
  );
}

function TodoRow({ todo }: { todo: AppState['todos'][string] }) {
  // Factory bindings: pass per-instance params; the handler dispatches
  // tuples built from those params at click time.
  const handlers = useBoundActions('todo-item', { id: todo.id });
  return (
    <li
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        padding: '0.25rem 0',
      }}
    >
      <input
        type="checkbox"
        checked={todo.done}
        onChange={() => handlers.onToggle?.()}
      />
      <span
        style={{
          textDecoration: todo.done ? 'line-through' : 'none',
          color: todo.done ? 'var(--sl-color-gray-3)' : undefined,
        }}
      >
        {todo.text}
      </span>
    </li>
  );
}
