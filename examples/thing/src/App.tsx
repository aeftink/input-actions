import { StoreProvider } from '@input-actions/core';
import HistoryBar from './components/HistoryBar';
import TodoComposer from './components/TodoComposer';
import TodoList from './components/TodoList';
import { store } from './store';

export default function App() {
  return (
    <StoreProvider store={store}>
      <div className="app">
        <header className="app-header">
          <h1>Todos with undo/redo</h1>
          <p>
            Actions go through the standard <code>input-actions</code>{' '}
            dispatch. The <code>ThingAdapter</code> wraps each one in{' '}
            <code>@thi.ng/atom</code>'s <code>History</code> so every
            dispatch is an undoable step — no middleware, no reducers, no
            plugin.
          </p>
        </header>
        <main>
          <HistoryBar />
          <TodoComposer />
          <TodoList />
        </main>
      </div>
    </StoreProvider>
  );
}
