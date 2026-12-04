import { reaction } from 'mobx';
import { useEffect, useState } from 'react';
import type { AppState, Todo } from '../store';
import { store } from '../store';

/**
 * Debug log driven by a MobX `reaction`. Not a React subscription — the
 * reaction observes the underlying MobX box directly, runs whenever the
 * todos array changes, and pushes a timestamped entry into local state.
 *
 * Demonstrates the MobX-side payoff: reactive reads outside React's
 * lifecycle, declared once, no manual `subscribe`/`unsubscribe` plumbing.
 * Dispose returned by `reaction` runs on cleanup.
 */
export default function DebugLog() {
  const [entries, setEntries] = useState<string[]>([]);

  useEffect(() => {
    return reaction(
      () => (store.getBox().get() as AppState).todos,
      (todos: Todo[], prev: Todo[]) => {
        const delta = todos.length - prev.length;
        const tag = delta > 0 ? '+' : delta < 0 ? '-' : '~';
        const stamp = new Date().toLocaleTimeString();
        setEntries((current) =>
          [...current, `${stamp} ${tag} (${todos.length} total)`].slice(-10),
        );
      },
    );
  }, []);

  return (
    <div className="debug-log">
      <h3>MobX reaction log</h3>
      <p className="hint">
        Every todos change appears here via <code>reaction</code> — fed from
        the same observable that drives <code>useStore</code>.
      </p>
      {entries.length === 0 ? (
        <p className="empty">No state changes yet.</p>
      ) : (
        <ol className="entries">
          {entries.map((entry, i) => (
            <li key={i}>{entry}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
