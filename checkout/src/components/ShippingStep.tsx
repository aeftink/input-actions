import { useAsyncOperation, useBoundActions, useStore } from '@input-actions/core';
import { formatMoney } from '../prepare';
import type { AppState } from '../types';
import WizardNav from './WizardNav';

/**
 * The shipping step demonstrates onEnter doing useful work. When the
 * machine enters `shipping`, the FSM hook fires the `fetchShippingRates`
 * async action automatically (strategy: prevent). The step itself just
 * reads `_async.fetch-rates` for loading state and `state.shipping.rates`
 * for the result.
 */
export default function ShippingStep() {
  const rates = useStore<AppState, AppState['shipping']['rates']>(
    (s) => s.shipping.rates,
    (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i]?.id),
  );
  const selectedId = useStore<AppState, string>(
    (s) => s.shipping.selectedRateId,
  );
  const op = useAsyncOperation('fetch-rates', { clearOnUnmount: false });

  return (
    <div className="step">
      <h2>Shipping method</h2>
      {op.isLoading && rates.length === 0 ? (
        <p className="hint">Fetching rates…</p>
      ) : (
        <ul className="rates">
          {rates.map((rate) => (
            <RateRow
              key={rate.id}
              id={rate.id}
              label={rate.label}
              amountCents={rate.amountCents}
              estDays={rate.estDays}
              selected={selectedId === rate.id}
            />
          ))}
        </ul>
      )}
      <WizardNav />
    </div>
  );
}

function RateRow({
  id,
  label,
  amountCents,
  estDays,
  selected,
}: {
  id: string;
  label: string;
  amountCents: number;
  estDays: string;
  selected: boolean;
}) {
  const handlers = useBoundActions('shipping.rate', { id });
  return (
    <li className={selected ? 'rate selected' : 'rate'}>
      <button
        type="button"
        className="rate__button"
        onClick={() => handlers.onSelect?.()}
      >
        <span className="rate__radio" aria-hidden>
          {selected ? '◉' : '○'}
        </span>
        <span className="rate__label">
          <strong>{label}</strong>
          <small>{estDays}</small>
        </span>
        <span className="rate__price">{formatMoney(amountCents)}</span>
      </button>
    </li>
  );
}
