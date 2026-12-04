import { useStore } from '@input-actions/core';
import { formatMoney } from '../prepare';
import type { AppState } from '../types';
import WizardNav from './WizardNav';

/**
 * Success terminal. `onEnter` on this state schedules an auto-reset back
 * to `cart` after 5 seconds via `machine/delay`. The user can also click
 * "Start over" to reset immediately — `wizard.nav` exposes `onReset` only
 * in this mode.
 */
export default function ConfirmedStep() {
  const order = useStore<AppState, AppState['order']>((s) => s.order);

  return (
    <div className="step confirmed">
      <div className="confirmed__check">✓</div>
      <h2>Order placed!</h2>
      {order && (
        <p>
          Order <strong>{order.id}</strong> — total{' '}
          <strong>{formatMoney(order.totalCents)}</strong>
        </p>
      )}
      <p className="hint">Resetting to the cart in 5 seconds…</p>
      <WizardNav />
    </div>
  );
}
