import { useState } from 'react';
import { useLocalActions, type Action } from '@input-actions/core';
import './CounterDemo.css';

/**
 * Live counter that doubles as an action-tuple inspector.
 *
 * Every dispatch goes through a tiny wrapper that pushes the tuple into a
 * local log alongside firing it. The point: the dispatch wrapper is a React
 * tax; the *data* in the tuple is what the library actually cares about.
 * Visitors see the action they triggered as a literal JSON-y array.
 */
export default function CounterDemo() {
  const { state, dispatch: rawDispatch } = useLocalActions({ count: 0 });
  const [log, setLog] = useState<Action[]>([]);

  const dispatch = (action: Action) => {
    setLog((prev) => [action, ...prev].slice(0, 8));
    rawDispatch(action);
  };

  return (
    <div className="ia-counter">
      <div className="ia-counter__row">
        <div className="ia-counter__controls">
          <button
            type="button"
            onClick={() => dispatch(['action/decrement', ['count']])}
            aria-label="Decrement"
          >
            −
          </button>
          <span className="ia-counter__value">{state.count}</span>
          <button
            type="button"
            onClick={() => dispatch(['action/increment', ['count']])}
            aria-label="Increment"
          >
            +
          </button>
          <button
            type="button"
            className="ia-counter__reset"
            onClick={() => dispatch(['action/reset'])}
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
            <code>{formatAction(action)}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}

function formatAction(action: Action): string {
  // Render the tuple as a copy-pasteable literal. Keep paths as arrays so
  // the demo matches what you'd type in a real component.
  return JSON.stringify(action);
}
