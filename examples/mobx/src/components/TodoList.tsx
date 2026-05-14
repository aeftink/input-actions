import { useDispatch, useStore } from '@input-actions/core';
import type { AppState, Todo } from '../store';

export default function TodoList() {
  const todos = useStore<AppState, Todo[]>((s) => s.todos);
  const dispatch = useDispatch();

  if (todos.length === 0) {
    return (
      <p className="empty">
        No todos yet. Add one above. Watch the browser tab title — it
        reflects the active count via MobX <code>autorun</code>.
      </p>
    );
  }

  const toggle = (id: string) => {
    const next = todos.map((t) =>
      t.id === id ? { ...t, done: !t.done } : t,
    );
    dispatch(['action/save', ['todos'], next]);
  };

  const remove = (id: string) => {
    dispatch([
      'action/save',
      ['todos'],
      todos.filter((t) => t.id !== id),
    ]);
  };

  return (
    <ul className="todos">
      {todos.map((todo) => (
        <li key={todo.id} className={todo.done ? 'done' : ''}>
          <label>
            <input
              type="checkbox"
              checked={todo.done}
              onChange={() => toggle(todo.id)}
            />
            <span>{todo.text}</span>
          </label>
          <button
            type="button"
            className="ghost"
            onClick={() => remove(todo.id)}
            aria-label={`Remove ${todo.text}`}
          >
            ×
          </button>
        </li>
      ))}
    </ul>
  );
}
