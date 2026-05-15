import { useAsyncOperation, useStore } from '@input-actions/core';
import {
  formatMoney,
  prepareCart,
  prepareTotals,
  shallowEqualCart,
} from '../prepare';
import type { AppState } from '../types';
import WizardNav from './WizardNav';

/**
 * Final pre-charge review. Entering `review` triggers the `calculateTax`
 * async via onEnter; loading state is read from `_async.calculate-tax`.
 */
export default function ReviewStep() {
  const cart = useStore<AppState, ReturnType<typeof prepareCart>>(
    (s) => prepareCart(s),
    shallowEqualCart,
  );
  const totals = useStore<AppState, ReturnType<typeof prepareTotals>>(
    (s) => prepareTotals(s),
    (a, b) =>
      a.subtotalCents === b.subtotalCents &&
      a.shippingCents === b.shippingCents &&
      a.taxCents === b.taxCents &&
      a.totalCents === b.totalCents,
  );
  const address = useStore<AppState, AppState['address']>((s) => s.address);
  const cardLast4 = useStore<AppState, string>((s) =>
    s.payment.cardNumber.replace(/\s/g, '').slice(-4),
  );
  const taxOp = useAsyncOperation('calculate-tax', { clearOnUnmount: false });

  return (
    <div className="step">
      <h2>Review your order</h2>

      <section className="review-block">
        <h3>Items</h3>
        <ul className="review-lines">
          {cart.lines.map((line) => (
            <li key={line.index}>
              <span>
                {line.item.image} {line.qty} × {line.item.name}
              </span>
              <span>{formatMoney(line.subtotalCents)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="review-block">
        <h3>Shipping to</h3>
        <p>
          {address.name}
          <br />
          {address.line1}
          <br />
          {address.city}, {address.postalCode}
          <br />
          {address.country}
        </p>
      </section>

      <section className="review-block">
        <h3>Payment</h3>
        <p>Card ending in {cardLast4 || '••••'}</p>
      </section>

      <section className="review-block totals">
        <div className="total-row">
          Subtotal <span>{formatMoney(totals.subtotalCents)}</span>
        </div>
        <div className="total-row">
          Shipping <span>{formatMoney(totals.shippingCents)}</span>
        </div>
        <div className="total-row">
          Tax{' '}
          <span>
            {taxOp.isLoading ? 'calculating…' : formatMoney(totals.taxCents)}
          </span>
        </div>
        <div className="total-row grand">
          Total <strong>{formatMoney(totals.totalCents)}</strong>
        </div>
      </section>

      <WizardNav />
    </div>
  );
}
