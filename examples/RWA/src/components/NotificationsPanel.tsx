import { useStore } from '@input-actions/core';
import type { AppState, Notification as NotifT } from '../types';
import NotificationItem from './Notification';

/**
 * Top-right toast stack. Reads `state.notifications` as the stable list;
 * each child `NotificationItem` owns its own auto-dismiss timer via a
 * per-instance setTimeout. N notifications = N parallel one-shot timers,
 * all cleaned up by component unmount. The store sees one push (when the
 * notification arrives) and one filter (when it dismisses) — no per-tick
 * dispatches.
 *
 * The pattern generalizes the single-timer Send Bonus expiry watcher:
 * instead of one watcher tracking one timestamp, each rendered child
 * tracks its own timestamp. List membership and id stability do the
 * mounting/unmounting work — nothing to reconcile manually.
 */
export default function NotificationsPanel() {
  const items = useStore<AppState, NotifT[]>(
    (s) => s.notifications,
    (a, b) => a === b || (a.length === b.length && a.every((n, i) => n.id === b[i]?.id)),
  );

  if (items.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map((n) => (
        <NotificationItem key={n.id} notification={n} />
      ))}
    </div>
  );
}
