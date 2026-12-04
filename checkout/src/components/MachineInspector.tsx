import { useStateMachine, useStore } from '@input-actions/core';
import type { AppState } from '../types';

/**
 * Always-on debug panel. Shows the current FSM mode, what the validator
 * says is reachable from here, and any error sitting on the machine slice.
 * Useful for both demoing the FSM features and for live debugging.
 */
export default function MachineInspector() {
  const { currentMode, allowedTransitions } = useStateMachine('checkout');
  const machineError = useStore<AppState, string | undefined>(
    (s) => s.checkout.error,
  );

  return (
    <details className="inspector" open>
      <summary>
        Machine: <code>checkout</code> — <code>{currentMode}</code>
      </summary>
      <dl>
        <dt>Allowed transitions</dt>
        <dd>
          {allowedTransitions.length === 0 ? (
            <span className="hint-small">none</span>
          ) : (
            allowedTransitions.map((m) => (
              <code key={m} className="transition-chip">
                → {m}
              </code>
            ))
          )}
        </dd>
        {machineError && (
          <>
            <dt>Last machine error</dt>
            <dd className="error">{machineError}</dd>
          </>
        )}
      </dl>
      <p className="hint hint-small">
        Open Redux DevTools to step through every transition.
      </p>
    </details>
  );
}
