'use client';

import { useEffect } from 'react';
import { useBoundActions, useStore } from '@input-actions/core';
import type { AppState, Notification as NotifT } from '@/lib/types';

export default function NotificationsPanel() {
  const items = useStore<AppState, NotifT[]>(
    (s) => s.notifications,
    (a, b) =>
      a === b ||
      (a.length === b.length && a.every((n, i) => n.id === b[i]?.id)),
  );

  if (items.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map((n) => (
        <Toast key={n.id} notification={n} />
      ))}
    </div>
  );
}

function Toast({ notification }: { notification: NotifT }) {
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
    const id = setTimeout(() => dismissH.onClick?.(), remaining);
    return () => clearTimeout(id);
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
