import { useAsyncOperation, useStore } from '@input-actions/core';
import type { AppState, PendingMessage } from '../types';

/**
 * Outbox: messages composed while disconnected are pushed here. The
 * connection FSM's onEnter('connected') hook fires `flushOutbox`, which
 * queues a send per pending entry (strategy: queue → serialised drain).
 *
 * Watch this panel while toggling the connection: queue up a few offline
 * messages, click Connect, and they fan out one by one as the queue drains.
 */
export default function OutboxPanel() {
  const outbox = useStore<AppState, PendingMessage[]>((s) => s.outbox);
  const flushOp = useAsyncOperation('flush-outbox', { clearOnUnmount: false });
  const sendOp = useAsyncOperation('send-message', { clearOnUnmount: false });

  if (outbox.length === 0 && !flushOp.isLoading && !sendOp.isLoading) {
    return null;
  }

  return (
    <section className="panel outbox">
      <header className="panel-header">
        <h3>Outbox</h3>
        {sendOp.isLoading && <span className="hint-small">sending...</span>}
      </header>
      {outbox.length === 0 ? (
        <p className="hint hint-small">draining...</p>
      ) : (
        <ul className="outbox-list">
          {outbox.map((m) => (
            <li key={m.tempId}>
              <span className="outbox-channel">{m.channelId}</span>
              <span>{m.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
