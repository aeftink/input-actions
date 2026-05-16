import { useDispatch, useStore } from '@input-actions/core';
import { useExpiry } from '@input-actions/timers';
import { notification } from '../handlers';
import type { AppState } from '../types';

/**
 * One-shot watcher for the Send Bonus expiry. Reads the stable
 * `offer.expiresAt` timestamp from the store; `useExpiry` schedules a
 * single setTimeout that fires the clear+toast dispatch when the target
 * is reached. Re-arms when `expiresAt` changes (renewed / claimed /
 * cancelled).
 *
 * The previous inline version is now a thin wrapper around
 * `@input-actions/timers`. The package owns the lifecycle details
 * (setTimeout cleanup, callback-ref to avoid re-arms on closure changes,
 * already-past handling).
 */
export default function OfferExpiryWatch() {
  const expiresAt = useStore<AppState, number | null>((s) => s.offer.expiresAt);
  const dispatch = useDispatch();

  useExpiry(expiresAt, () => {
    dispatch([
      'action/batch',
      [
        ['action/save', ['offer', 'expiresAt'], null],
        [
          'action/push',
          ['notifications'],
          notification('info', 'Send Bonus expired'),
        ],
      ],
    ]);
  });

  return null;
}
