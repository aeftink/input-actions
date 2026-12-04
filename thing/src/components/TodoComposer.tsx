import { useDispatch, useStore } from '@input-actions/core';
import type { AppState, Todo } from '../store';

export default function TodoComposer() {
  const draft = useStore<AppState, string>((s) => s.draft);
  const dispatch = useDispatch();

  const addTodo = () => {
    const text = draft.trim();
    if (!text) return;
    const todo: Todo = {
      id: crypto.randomUUID(),
      text,
      done: false,
    };
    // Batched: push the todo AND clear the draft as one undoable step.
    dispatch([
      'action/batch',
      [
        ['action/push', ['todos'], todo],
        ['action/save', ['draft'], ''],
      ],
    ]);
  };

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        addTodo();
      }}
    >
      <input
        type="text"
        value={draft}
        placeholder="Add a todo…"
        onChange={(e) =>
          dispatch(['action/save', ['draft'], e.target.value])
        }
      />
      <button type="submit" disabled={!draft.trim()}>
        Add
      </button>
    </form>
  );
}
