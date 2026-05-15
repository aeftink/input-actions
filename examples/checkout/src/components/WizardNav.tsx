import { useBoundActions, useStore } from '@input-actions/core';
import { prepareWizardGate } from '../prepare';
import type { AppState } from '../types';

/**
 * Reusable footer used by all steps. The handler set returned by
 * `useBoundActions('wizard.nav')` changes shape per mode — so we just
 * render whichever buttons exist. The gate (canAdvance / blockerMessage)
 * comes from `prepareWizardGate(state)`, a pure selector.
 */
export default function WizardNav() {
  const handlers = useBoundActions('wizard.nav');
  const gate = useStore<AppState, ReturnType<typeof prepareWizardGate>>(
    (s) => prepareWizardGate(s),
    (a, b) =>
      a.canAdvance === b.canAdvance && a.blockerMessage === b.blockerMessage,
  );

  return (
    <footer className="wizard-nav">
      <div className="wizard-nav__left">
        {handlers.onBack && (
          <button
            type="button"
            className="ghost"
            onClick={() => handlers.onBack?.()}
          >
            ← Back
          </button>
        )}
      </div>
      <div className="wizard-nav__right">
        {!gate.canAdvance && gate.blockerMessage && (
          <span className="hint hint-small">{gate.blockerMessage}</span>
        )}
        {handlers.onNext && (
          <button
            type="button"
            onClick={() => handlers.onNext?.()}
            disabled={!gate.canAdvance}
          >
            Next →
          </button>
        )}
        {handlers.onReset && (
          <button type="button" onClick={() => handlers.onReset?.()}>
            Start over
          </button>
        )}
        {handlers.onRetry && (
          <button type="button" onClick={() => handlers.onRetry?.()}>
            Try again
          </button>
        )}
      </div>
    </footer>
  );
}
