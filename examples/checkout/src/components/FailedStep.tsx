import { useStore } from '@input-actions/core';
import type { AppState } from '../types';
import WizardNav from './WizardNav';

/**
 * Recovery state. The `wizard.nav` machine-rooted binding exposes both
 * `onBack` (edit card details) and `onRetry` (re-fire the charge) in this
 * mode. The retry path clears the prior async slot and transitions back
 * to `submitting`, whose onEnter re-runs `chargeCard`.
 */
export default function FailedStep() {
  const error = useStore<AppState, string | undefined>((s) => s.paymentError);

  return (
    <div className="step failed">
      <div className="failed__x">×</div>
      <h2>Payment didn't go through</h2>
      <p className="hint">{error ?? 'Card declined.'}</p>
      <WizardNav />
    </div>
  );
}
