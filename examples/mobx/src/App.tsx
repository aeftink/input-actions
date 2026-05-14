import { StoreProvider } from '@input-actions/core';
import DebugLog from './components/DebugLog';
import TodoComposer from './components/TodoComposer';
import TodoList from './components/TodoList';
import { store } from './store';

export default function App() {
  return (
    <StoreProvider store={store}>
      <div className="app">
        <header className="app-header">
          <h1>Todos</h1>
          <p>
            Dispatches go through the standard <code>input-actions</code> API.
            MobX <code>autorun</code> updates the browser tab title with the
            active count; <code>reaction</code> feeds the log on the right —
            both observing the same underlying observable as{' '}
            <code>useStore</code>.
          </p>
        </header>
        <main className="layout">
          <section className="primary">
            <TodoComposer />
            <TodoList />
          </section>
          <aside className="aside">
            <DebugLog />
          </aside>
        </main>
      </div>
    </StoreProvider>
  );
}
