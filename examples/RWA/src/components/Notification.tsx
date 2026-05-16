import { useEffect } from 'react';
import { useBoundActions, useStore } from '@input-actions/core';
import type { AppState, Notification as NotifT } from '../types';

/**
 * A single toast. Owns its own setTimeout that fires exactly once when
 * `expiresAt - Date.now()` ms have passed and dispatches a dismiss for
 * this id. If the user dismisses the toast manually first, the component
 * unmounts and the effect's cleanup clears the pending timeout.
 *
 * The toast's display time doesn't tick — only the wall clock advances
 * the underlying countdown, and we're not showing a per-second counter.
 * If you wanted a "fading progress bar" inside the toast, that'd be a
 * `useCountdown` call exactly like OfferBanner uses.
 */
export default function NotificationItem({
  notification,
}: {
  notification: NotifT;
}) {
  const all = useStore<AppState, NotifT[]>((s) => s.notifications);
  const dismissH = useBoundActions('notification.dismiss', {
    id: notification.id,
    all,
  });

  useEffect(() => {
    const remaining = notification.expiresAt - Date.now();
    if (remaining <= 0) {
      dismissH.onClick?.();
      return;
    }
    const id = setTimeout(() => {
      dismissH.onClick?.();
    }, remaining);
    return () => clearTimeout(id);
    // Intentionally only depends on the id: the dismiss handler closes
    // over the `all` array which changes whenever ANY notification is
    // added or removed, but we only want this effect to re-run if the
    // *target* notification changes (it shouldn't — ids are stable).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notification.id, notification.expiresAt]);

  return (
    <div
      className={`toast toast--${notification.kind}`}
      role={notification.kind === 'error' ? 'alert' : 'status'}
    >
      <span className="toast__text">{notification.text}</span>
      <button
        className="toast__dismiss"
        onClick={() => dismissH.onClick?.()}
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  );
}
