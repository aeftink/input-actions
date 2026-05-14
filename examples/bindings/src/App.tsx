import {
  createSimpleStore,
  StoreProvider,
  useBoundActions,
  useDispatch,
  useStore,
} from '@input-actions/core';
import { appBindings } from './bindings';
import { initialState, prepareUIData, type AppState, type Todo } from './prepare';

const store = createSimpleStore(initialState);

export default function App() {
  return (
    <StoreProvider store={store} bindings={appBindings}>
      <div className="page">
        <header>
          <h1>Action bindings</h1>
          <p className="hint">
            Two columns, one shared store. The left column dispatches inline;
            the right column references behaviour by id from a central{' '}
            <code>defineBindings(...)</code> registry. Toggle a todo on either
            side — the other side reflects the change immediately, because
            both routes terminate in the same executor.
          </p>
        </header>
        <main className="columns">
          <InlineColumn />
          <BindingsColumn />
        </main>
      </div>
    </StoreProvider>
  );
}

/* ---------- Shared visual building blocks ---------- */

function TodoView({
  todo,
  onToggle,
  onDelete,
}: {
  todo: Todo;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <li className={todo.done ? 'todo done' : 'todo'}>
      <label>
        <input type="checkbox" checked={todo.done} onChange={onToggle} />
        <span>{todo.text}</span>
      </label>
      <button className="delete" onClick={onDelete} aria-label="Delete todo">
        ×
      </button>
    </li>
  );
}

/* ---------- Inline column ---------- */

function InlineColumn() {
  const data = useStore<AppState, ReturnType<typeof prepareUIData>>(
    (s) => prepareUIData(s),
    shallowEqualUIData,
  );
  const dispatch = useDispatch();

  return (
    <section className="column">
      <h2>
        Inline <small>dispatch in JSX</small>
      </h2>
      <Composer
        draft={data.draft}
        hasDraft={data.hasDraft}
        onDraftChange={(value) =>
          dispatch(['action/save', ['draft'], value])
        }
        onSubmit={() => {
          if (!data.hasDraft) return;
          const id = String(Date.now());
          dispatch([
            'action/save',
            ['todos', id],
            { id, text: data.draft, done: false },
          ]);
          dispatch(['action/save', ['draft'], '']);
        }}
      />
      <TodoList>
        {data.visibleTodos.map((todo) => (
          <TodoView
            key={todo.id}
            todo={todo}
            onToggle={() =>
              dispatch(['action/toggle', ['todos', todo.id, 'done']])
            }
            onDelete={() =>
              dispatch(['action/save', ['todos', todo.id], undefined])
            }
          />
        ))}
      </TodoList>
    </section>
  );
}

/* ---------- Bindings column ---------- */

function BindingsColumn() {
  const data = useStore<AppState, ReturnType<typeof prepareUIData>>(
    (s) => prepareUIData(s),
    shallowEqualUIData,
  );
  const draftHandlers = useBoundActions('composer.draft');
  const submitHandlers = useBoundActions('composer.submit', {
    draft: data.draft,
  });

  return (
    <section className="column">
      <h2>
        Bindings <small>behaviour by id</small>
      </h2>
      <Composer
        draft={data.draft}
        hasDraft={data.hasDraft}
        onDraftChange={(_, event) => draftHandlers.onChange?.(event)}
        onSubmit={() => data.hasDraft && submitHandlers.onClick?.()}
      />
      <TodoList>
        {data.visibleTodos.map((todo) => (
          <BoundTodoView key={todo.id} todo={todo} />
        ))}
      </TodoList>
    </section>
  );
}

function BoundTodoView({ todo }: { todo: Todo }) {
  const handlers = useBoundActions('todo-item', { id: todo.id });
  return (
    <TodoView
      todo={todo}
      onToggle={() => handlers.onToggle?.()}
      onDelete={() => handlers.onDelete?.()}
    />
  );
}

/* ---------- Composer & list scaffolding (both columns) ---------- */

function Composer({
  draft,
  hasDraft,
  onDraftChange,
  onSubmit,
}: {
  draft: string;
  hasDraft: boolean;
  onDraftChange: (value: string, event: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: () => void;
}) {
  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <input
        type="text"
        value={draft}
        placeholder="Add a todo..."
        onChange={(e) => onDraftChange(e.target.value, e)}
      />
      <button type="submit" disabled={!hasDraft}>
        Add
      </button>
    </form>
  );
}

function TodoList({ children }: { children: React.ReactNode }) {
  return <ul className="todo-list">{children}</ul>;
}

/* ---------- Selector equality ---------- */

function shallowEqualUIData(
  a: ReturnType<typeof prepareUIData>,
  b: ReturnType<typeof prepareUIData>,
) {
  if (a.draft !== b.draft) return false;
  if (a.hasDraft !== b.hasDraft) return false;
  if (a.visibleTodos.length !== b.visibleTodos.length) return false;
  for (let i = 0; i < a.visibleTodos.length; i++) {
    const x = a.visibleTodos[i];
    const y = b.visibleTodos[i];
    if (x.id !== y.id || x.text !== y.text || x.done !== y.done) return false;
  }
  return true;
}
