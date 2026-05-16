import { useStore } from '@input-actions/core';
import { formatCountdown, useCountdown } from '@input-actions/timers';
import type { AppState } from '../types';

/**
 * "Send Bonus" banner — 10-minute promo where the bank adds $1 to the
 * recipient on the user's next outgoing payment.
 *
 * Reads ONE stable timestamp from the store (`offer.expiresAt`) and
 * computes the remaining time in render via `useCountdown`. The per-
 * second tick lives entirely inside this component's local state — it
 * never reaches the store, so no other subscriber re-renders on tick,
 * Redux DevTools stays readable, and time-travel debugging still means
 * something.
 *
 * The expiry itself is handled by a sibling watcher (`OfferExpiryWatch`)
 * that holds one `setTimeout` instead of polling.
 */
export default function OfferBanner() {
  const expiresAt = useStore<AppState, number | null>((s) => s.offer.expiresAt);
  const { remainingMs, isActive } = useCountdown(expiresAt);

  if (!isActive) return null;

  return (
    <div className="offer-banner">
      <span className="offer-banner__badge">💸</span>
      <span className="offer-banner__title">
        <strong>Send Bonus</strong> active — bank adds <strong>$1</strong> to your next recipient
      </span>
      <span className="offer-banner__time" aria-label="time remaining">
        {formatCountdown(remainingMs)}
      </span>
    </div>
  );
}
