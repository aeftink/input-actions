import { useEffect, useRef } from 'react';
import { useDispatch, useStore } from '@input-actions/core';
import { notification } from '../handlers';
import { startIncomingTicker } from '../mockBackend';
import type { AppState, FeedTab, Transaction, User } from '../types';

/**
 * Headless component that subscribes to the mock backend's incoming-
 * transaction ticker and dispatches each emission into state.
 *
 * The pattern: an *external source* (here `setInterval`, but the shape is
 * the same for WebSockets, SSE, or push messages) yields one value at a
 * time. The component owns one subscription, dispatches one action per
 * value, and tears down on unmount. The ticker's interval never appears
 * in the store — the store only sees the resulting `Transaction` per
 * emission.
 *
 * Why refs for the latest store snapshots: the ticker subscription is
 * armed once per authenticated session. If we re-armed every time
 * `transactionOrder` or `users` changed, the timer would reset on every
 * dispatch — including the dispatches the ticker itself fires, creating a
 * feedback loop. The ref pattern is the React idiom for "callback that
 * sees fresh values but doesn't trigger re-subscription."
 */
export default function IncomingTickerWatch() {
  const dispatch = useDispatch();
  const meId = useStore<AppState, string | null>((s) => s.currentUserId);

  // Fresh snapshot refs read at callback time, not effect-arm time.
  const ordersRef = useRef<Record<FeedTab, string[]>>({
    public: [],
    contacts: [],
    personal: [],
  });
  const usersRef = useRef<Record<string, User>>({});
  const tabOrders = useStore<AppState, Record<FeedTab, string[]>>(
    (s) => s.transactionOrder,
  );
  const users = useStore<AppState, Record<string, User>>((s) => s.users);
  ordersRef.current = tabOrders;
  usersRef.current = users;

  useEffect(() => {
    if (!meId) return;
    return startIncomingTicker((tx: Transaction) => {
      const orders = ordersRef.current;
      const us = usersRef.current;
      const involvesMe = tx.senderId === meId || tx.receiverId === meId;
      const updates: { tab: FeedTab; ids: string[] }[] = [];

      // Prepend into feeds the user has already loaded. Feeds not yet
      // viewed will pick the new tx up the next time they fetch.
      if (orders.public.length > 0) {
        updates.push({ tab: 'public', ids: [tx.id, ...orders.public] });
      }
      if (orders.contacts.length > 0) {
        updates.push({ tab: 'contacts', ids: [tx.id, ...orders.contacts] });
      }
      if (involvesMe && orders.personal.length > 0) {
        updates.push({ tab: 'personal', ids: [tx.id, ...orders.personal] });
      }

      const sideEffects: any[] = [
        ['action/save', ['transactions', tx.id], tx],
        ...updates.map((u) => [
          'action/save' as const,
          ['transactionOrder', u.tab],
          u.ids,
        ]),
      ];

      if (tx.receiverId === meId) {
        const sender = us[tx.senderId];
        const senderName = sender ? sender.firstName : 'Someone';
        sideEffects.push([
          'action/push',
          ['notifications'],
          notification(
            'success',
            `${senderName} sent you $${(tx.amountCents / 100).toFixed(2)} · ${tx.note}`,
          ),
        ]);
      }

      dispatch(['action/batch', sideEffects]);
    }, meId);
  }, [meId, dispatch]);

  return null;
}
