import {
  useAsyncOperation,
  useBoundActions,
  useStateMachine,
  useStore,
} from '@input-actions/core';
import type { AppState } from '../types';

const STATUS_LABELS: Record<string, string> = {
  disconnected: 'Disconnected',
  connecting: 'Connecting...',
  connected: 'Connected',
  reconnecting: 'Reconnecting...',
};

/**
 * Top bar. The button's behaviour is driven by `connection.controls`, a
 * machine-rooted binding entry that exposes different handlers per mode:
 *   disconnected → onPrimary fires connect + transitions to connecting; the
 *                  async op's own onSuccess / onError closes the cycle
 *   connecting   → no handlers (button hidden)
 *   connected    → onPrimary disconnects
 *   reconnecting → onPrimary cancels and disconnects
 *
 * The error indicator subscribes to `_async.connect.error` via useAsyncOperation.
 */
export default function ConnectionBar() {
  const { currentMode } = useStateMachine('connection');
  const handlers = useBoundActions('connection.controls');
  const connectOp = useAsyncOperation('connect', { clearOnUnmount: false });
  const me = useStore<AppState, AppState['me']>((s) => s.me);

  const buttonLabel =
    currentMode === 'disconnected' ? 'Connect' : 'Disconnect';

  return (
    <header className="connection-bar">
      <div className="brand">
        <span className={`status status-${currentMode}`} />
        <strong>chat</strong>
        <span className="status-text">{STATUS_LABELS[currentMode]}</span>
        {currentMode === 'disconnected' && connectOp.hasError && (
          <span className="error">— {connectOp.error}</span>
        )}
      </div>
      <div className="me">
        <span className="me-name">{me.name}</span>
        {handlers.onPrimary && (
          <button onClick={() => handlers.onPrimary?.()}>{buttonLabel}</button>
        )}
      </div>
    </header>
  );
}
