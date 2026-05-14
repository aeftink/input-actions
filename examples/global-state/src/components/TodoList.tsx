import { executeActions, useDispatch, useStore } from '@input-actions/core';

interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

function TodoList() {
  // Subscribe only to the todos slice — user/cart updates won't re-render
  // this view.
  const todos = useStore<any, any>((s) => s.todos);
  const dispatch = useDispatch();

  // Filter todos based on current filter
  const filteredTodos = todos.items.filter((todo: Todo) => {
    switch (todos.filter) {
      case 'active':
        return !todo.completed;
      case 'completed':
        return todo.completed;
      default:
        return true;
    }
  });

  const addTodo = () => {
    if (!todos.newTodoText.trim()) return;

    const newTodo: Todo = {
      id: Date.now().toString(),
      text: todos.newTodoText.trim(),
      completed: false,
      createdAt: Date.now()
    };

    executeActions([
      ['action/batch', [
        ['action/push', ['todos', 'items'], newTodo],
        ['action/save', ['todos', 'newTodoText'], '']
      ]]
    ], dispatch);
  };

  const toggleTodo = (todoId: string) => {
    executeActions([
      ['action/save', ['todos', 'items'], todos.items.map((todo: Todo) =>
        todo.id === todoId ? { ...todo, completed: !todo.completed } : todo
      )]
    ], dispatch);
  };

  const deleteTodo = (todoId: string) => {
    executeActions([
      ['action/save', ['todos', 'items'], todos.items.filter((todo: Todo) => todo.id !== todoId)]
    ], dispatch);
  };

  const clearCompleted = () => {
    executeActions([
      ['action/save', ['todos', 'items'], todos.items.filter((todo: Todo) => !todo.completed)]
    ], dispatch);
  };

  const completedCount = todos.items.filter((todo: Todo) => todo.completed).length;
  const activeCount = todos.items.filter((todo: Todo) => !todo.completed).length;

  return (
    <div className="todo-container">
      <h2>Todo List</h2>
      <p>This demonstrates array operations, filtering, and batch actions with global state.</p>

      <div className="todo-input-section">
        <div className="todo-input">
          <input
            type="text"
            value={todos.newTodoText}
            placeholder="What needs to be done?"
            onInput={(e) => executeActions([
              ['action/save', ['todos', 'newTodoText'], 'event/target.value']
            ], dispatch, e)}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                addTodo();
              }
            }}
            className="new-todo-input"
          />
          <button
            onClick={addTodo}
            disabled={!todos.newTodoText.trim()}
            className="button primary"
          >
            Add Todo
          </button>
        </div>
      </div>

      <div className="todo-stats">
        <div className="stats-item">
          <span className="stat-number">{todos.items.length}</span>
          <span className="stat-label">Total</span>
        </div>
        <div className="stats-item">
          <span className="stat-number">{activeCount}</span>
          <span className="stat-label">Active</span>
        </div>
        <div className="stats-item">
          <span className="stat-number">{completedCount}</span>
          <span className="stat-label">Completed</span>
        </div>
      </div>

      <div className="todo-filters">
        <button
          className={`filter-btn ${todos.filter === 'all' ? 'active' : ''}`}
          onClick={() => executeActions([
            ['action/save', ['todos', 'filter'], 'all']
          ], dispatch)}
        >
          All
        </button>
        <button
          className={`filter-btn ${todos.filter === 'active' ? 'active' : ''}`}
          onClick={() => executeActions([
            ['action/save', ['todos', 'filter'], 'active']
          ], dispatch)}
        >
          Active
        </button>
        <button
          className={`filter-btn ${todos.filter === 'completed' ? 'active' : ''}`}
          onClick={() => executeActions([
            ['action/save', ['todos', 'filter'], 'completed']
          ], dispatch)}
        >
          Completed
        </button>
      </div>

      <div className="todo-list">
        {filteredTodos.length === 0 ? (
          <div className="empty-todos">
            <p>
              {todos.filter === 'all' && 'No todos yet. Add one above!'}
              {todos.filter === 'active' && 'No active todos. Great job!'}
              {todos.filter === 'completed' && 'No completed todos yet.'}
            </p>
          </div>
        ) : (
          filteredTodos.map((todo: Todo) => (
            <div key={todo.id} className={`todo-item ${todo.completed ? 'completed' : ''}`}>
              <label className="todo-checkbox">
                <input
                  type="checkbox"
                  checked={todo.completed}
                  onChange={() => toggleTodo(todo.id)}
                />
                <span className="checkmark"></span>
              </label>

              <span className="todo-text">{todo.text}</span>

              <span className="todo-date">
                {new Date(todo.createdAt).toLocaleDateString()}
              </span>

              <button
                onClick={() => deleteTodo(todo.id)}
                className="delete-btn"
                title="Delete todo"
              >
                ×
              </button>
            </div>
          ))
        )}
      </div>

      {completedCount > 0 && (
        <div className="todo-actions">
          <button
            onClick={clearCompleted}
            className="button secondary"
          >
            Clear Completed ({completedCount})
          </button>
        </div>
      )}

      <div className="bulk-actions">
        <button
          onClick={() => executeActions([
            ['action/save', ['todos', 'items'], todos.items.map((todo: Todo) => ({
              ...todo,
              completed: true
            }))]
          ], dispatch)}
          disabled={activeCount === 0}
          className="button small"
        >
          Mark All Complete
        </button>

        <button
          onClick={() => executeActions([
            ['action/save', ['todos', 'items'], todos.items.map((todo: Todo) => ({
              ...todo,
              completed: false
            }))]
          ], dispatch)}
          disabled={completedCount === 0}
          className="button small"
        >
          Mark All Active
        </button>

        <button
          onClick={() => executeActions([
            ['action/batch', [
              ['action/save', ['todos', 'items'], []],
              ['action/save', ['todos', 'newTodoText'], ''],
              ['action/save', ['todos', 'filter'], 'all']
            ]]
          ], dispatch)}
          disabled={todos.items.length === 0}
          className="button small secondary"
        >
          Clear All
        </button>
      </div>
    </div>
  );
}

export default TodoList;
