import { useStore } from '@input-actions/core';
import type { AppState, PresenceEntry } from '../types';

/**
 * Mock presence list. The mockBackend ticker flips `typing` booleans on
 * random users, and this view subscribes via a selector. Demonstrates
 * narrow-slice subscriptions: only this panel re-renders when presence
 * changes, not the message list or composer.
 */
export default function PresencePanel() {
  const entries = useStore<AppState, PresenceEntry[]>(
    (s) => Object.values(s.presence),
    shallowEqualPresence,
  );

  return (
    <section className="panel">
      <header className="panel-header">
        <h3>Presence</h3>
      </header>
      {entries.length === 0 ? (
        <p className="hint hint-small">Connect to see others</p>
      ) : (
        <ul className="presence-list">
          {entries.map((p) => (
            <li key={p.userId}>
              <span className={`dot${p.typing ? ' active' : ''}`} />
              <span>{p.name}</span>
              {p.typing && <span className="hint-small">typing...</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function shallowEqualPresence(a: PresenceEntry[], b: PresenceEntry[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x.userId !== y.userId || x.typing !== y.typing) return false;
  }
  return true;
}
