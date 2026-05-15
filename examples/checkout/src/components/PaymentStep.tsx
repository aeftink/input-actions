import { useBoundActions, useStore } from '@input-actions/core';
import type { AppState } from '../types';
import WizardNav from './WizardNav';

export default function PaymentStep() {
  const payment = useStore<AppState, AppState['payment']>((s) => s.payment);
  const cardH = useBoundActions('payment.cardNumber');
  const expH = useBoundActions('payment.expiry');
  const cvvH = useBoundActions('payment.cvv');

  return (
    <div className="step">
      <h2>Payment</h2>
      <p className="hint hint-small">
        Use any card number ≥ 12 digits. The handler simulates a ~1-in-3
        decline so the failure path is easy to see.
      </p>
      <div className="form-grid">
        <label className="field span-2">
          <span className="field-label">Card number</span>
          <input
            type="text"
            value={payment.cardNumber}
            placeholder="4242 4242 4242 4242"
            onChange={cardH.onChange}
            autoFocus
          />
        </label>
        <label className="field">
          <span className="field-label">Expiry (MM/YY)</span>
          <input
            type="text"
            value={payment.expiry}
            placeholder="12/29"
            onChange={expH.onChange}
          />
        </label>
        <label className="field">
          <span className="field-label">CVV</span>
          <input
            type="text"
            value={payment.cvv}
            placeholder="123"
            onChange={cvvH.onChange}
          />
        </label>
      </div>
      <WizardNav />
    </div>
  );
}
