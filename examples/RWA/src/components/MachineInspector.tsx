import { useStateMachine } from '@input-actions/core';

/**
 * Always-on debug panel. Shows the current mode of both FSMs plus their
 * allowed transitions. Useful for both demoing the FSM-driven design and
 * for live debugging.
 */
export default function MachineInspector() {
  const auth = useStateMachine('auth');
  const draft = useStateMachine('draft');

  return (
    <details className="inspector">
      <summary>
        <code>auth: {auth.currentMode}</code> ·{' '}
        <code>draft: {draft.currentMode}</code>
      </summary>
      <dl>
        <dt>auth → allowed</dt>
        <dd>
          {auth.allowedTransitions.length === 0 ? (
            <span className="hint-small">terminal</span>
          ) : (
            auth.allowedTransitions.map((m) => (
              <code key={m} className="chip">
                {m}
              </code>
            ))
          )}
        </dd>
        <dt>draft → allowed</dt>
        <dd>
          {draft.allowedTransitions.length === 0 ? (
            <span className="hint-small">terminal</span>
          ) : (
            draft.allowedTransitions.map((m) => (
              <code key={m} className="chip">
                {m}
              </code>
            ))
          )}
        </dd>
      </dl>
      <p className="hint hint-small">
        Open Redux DevTools to step through every dispatched action.
      </p>
    </details>
  );
}
