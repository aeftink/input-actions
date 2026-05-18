'use client';

import { useEffect, useState } from 'react';
import { useStore } from '@input-actions/core';
import { formatCountdown, useCountdown } from '@input-actions/timers';
import type { AppState } from '@/lib/types';

/**
 * Send Bonus banner. Reads ONE stable timestamp from the store (set by
 * the server at SSR time); `useCountdown` derives the per-second display
 * from the shared external clock. Only this component re-renders on tick.
 *
 * Gated on a `mounted` flag because the wall clock differs between server
 * and client — rendering the live countdown server-side would cause a
 * hydration mismatch. The brief "blank until mounted" is acceptable for
 * a non-critical banner.
 */
export default function OfferBanner() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const expiresAt = useStore<AppState, number | null>(
    (s) => s.offer.expiresAt,
  );
  const { remainingMs, isActive } = useCountdown(expiresAt);

  if (!mounted || !isActive) return null;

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
