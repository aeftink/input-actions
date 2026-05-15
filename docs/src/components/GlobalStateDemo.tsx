import {
  createSimpleStore,
  StoreProvider,
  useActions,
  useStore,
} from '@input-actions/core';
import './demo.css';

interface AppState {
  count: number;
}

// Module-scoped so the store survives Strict-mode double-mounts and lives
// for the lifetime of the island, not each component instance.
const store = createSimpleStore<AppState>({ count: 0 });

/**
 * Demonstrates two sibling components reading and writing the same store
 * via `useStore` and `useActions`. Click the buttons in Controls — the
 * Display panel updates without prop-drilling, because both subscribe to
 * the same source of truth.
 */
export default function GlobalStateDemo() {
  return (
    <StoreProvider store={store}>
      <div className="ia-demo">
        <div className="ia-demo__panels">
          <Display />
          <Controls />
        </div>
      </div>
    </StoreProvider>
  );
}

function Display() {
  const count = useStore<AppState, number>((s) => s.count);
  return (
    <div className="ia-demo__panel">
      <p className="ia-demo__panel-label">Display</p>
      <p className="ia-demo__value">{count}</p>
    </div>
  );
}

function Controls() {
  const actions = useActions();
  return (
    <div className="ia-demo__panel">
      <p className="ia-demo__panel-label">Controls</p>
      <div className="ia-demo__row">
        <button
          type="button"
          className="ia-demo__button"
          onClick={actions(['action/decrement', ['count']])}
        >
          −
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={actions(['action/increment', ['count']])}
        >
          +
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={actions(['action/increment', ['count'], 10])}
        >
          +10
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={actions(['action/reset'])}
        >
          Reset
        </button>
      </div>
    </div>
  );
}
