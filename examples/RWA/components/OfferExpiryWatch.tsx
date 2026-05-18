'use client';

import { useDispatch, useStore } from '@input-actions/core';
import { useExpiry } from '@input-actions/timers';
import { notification } from '@/lib/handlers';
import type { AppState } from '@/lib/types';

/**
 * One-shot watcher: when `offer.expiresAt` is reached, clear it and emit
 * a toast. Single setTimeout per active target; re-arms if the timestamp
 * changes; cleanup on unmount. All wrapped by the package's `useExpiry`.
 */
export default function OfferExpiryWatch() {
  const expiresAt = useStore<AppState, number | null>(
    (s) => s.offer.expiresAt,
  );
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
