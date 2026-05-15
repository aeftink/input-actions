import { useState } from 'react';
import { useLocalActions, type Action } from '@input-actions/core';
import './CounterDemo.css';

/**
 * Live counter that doubles as an action-tuple inspector.
 *
 * Uses the canonical `actions(...)` API from `useLocalActions`. Every
 * dispatch is intercepted and pushed into a local log so visitors see the
 * literal data the executor receives.
 */
export default function CounterDemo() {
  const { state, actions, dispatch: rawDispatch } = useLocalActions({ count: 0 });
  const [log, setLog] = useState<Action[]>([]);

  // Tiny wrapper so each click also records the action it triggered.
  // `actions(...)` returns a React event handler; we recreate that pipeline
  // here with the log shim baked in.
  const inspectable =
    (input: Action | Action[]) => (event?: React.SyntheticEvent) => {
      const list: Action[] = Array.isArray(input[0])
        ? (input as Action[])
        : [input as Action];
      setLog((prev) => [...list, ...prev].slice(0, 8));
      // Route through the normal pipeline so event placeholders, async,
      // and machine actions all still work.
      actions(input)(event);
    };

  return (
    <div className="ia-counter">
      <div className="ia-counter__row">
        <div className="ia-counter__controls">
          <button
            type="button"
            onClick={inspectable(['action/decrement', ['count']])}
            aria-label="Decrement"
          >
            −
          </button>
          <span className="ia-counter__value">{state.count}</span>
          <button
            type="button"
            onClick={inspectable(['action/increment', ['count']])}
            aria-label="Increment"
          >
            +
          </button>
          <button
            type="button"
            className="ia-counter__reset"
            onClick={() => {
              setLog((prev) => [['action/reset'], ...prev].slice(0, 8));
              // `action/reset` with no path is also a single-tuple shorthand.
              rawDispatch(['action/reset']);
            }}
          >
            reset
          </button>
        </div>
      </div>
      <p className="ia-counter__caption">Last dispatched actions</p>
      <ol className="ia-counter__log">
        {log.length === 0 && (
          <li className="ia-counter__log-empty">
            Click a button — the action tuple you dispatch shows up here.
          </li>
        )}
        {log.map((action, i) => (
          <li key={log.length - i} className="ia-counter__log-item">
            <code>{JSON.stringify(action)}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}
