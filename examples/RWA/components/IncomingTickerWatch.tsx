'use client';

import { useEffect, useRef } from 'react';
import { useDispatch, useStore } from '@input-actions/core';
import { simulateActivityAction } from '@/app/(authenticated)/actions';
import { notification } from '@/lib/handlers';
import type { AppState, FeedTab } from '@/lib/types';

/**
 * Polls a server action periodically to simulate other users' activity.
 *
 * Architectural shift from the Vite version: the ticker used to live in
 * the mock-backend module as a setInterval. With SSR and Server Actions
 * as the source of truth, "activity" is generated server-side per poll;
 * the client merely observes and dispatches the result into its store.
 *
 * Refs hold the latest store snapshots so the polling effect doesn't
 * re-arm on every dispatch — same pattern as the Vite version's ticker
 * watcher.
 */
const POLL_MS = 12_000;

export default function IncomingTickerWatch() {
  const dispatch = useDispatch();
  const meId = useStore<AppState, string | null>((s) => s.currentUserId);

  const ordersRef = useRef<Record<FeedTab, string[]>>({
    public: [],
    contacts: [],
    personal: [],
  });
  const usersRef = useRef<AppState['users']>({});
  const tabOrders = useStore<AppState, Record<FeedTab, string[]>>(
    (s) => s.transactionOrder,
  );
  const users = useStore<AppState, AppState['users']>((s) => s.users);
  ordersRef.current = tabOrders;
  usersRef.current = users;

  useEffect(() => {
    if (!meId) return;
    let cancelled = false;

    const tick = async () => {
      const result = await simulateActivityAction();
      if (cancelled || !result || 'error' in result) return;

      const tx = result.transaction;
      const involvesMe = tx.senderId === meId || tx.receiverId === meId;
      const orders = ordersRef.current;
      const us = usersRef.current;

      const sideEffects: any[] = [
        ['action/save', ['transactions', tx.id], tx],
        ['action/save', ['users', result.user.id], result.user],
        ['action/save', ['users', result.recipient.id], result.recipient],
      ];

      if (orders.public.length > 0) {
        sideEffects.push([
          'action/save',
          ['transactionOrder', 'public'],
          [tx.id, ...orders.public],
        ]);
      }
      if (orders.contacts.length > 0) {
        sideEffects.push([
          'action/save',
          ['transactionOrder', 'contacts'],
          [tx.id, ...orders.contacts],
        ]);
      }
      if (involvesMe && orders.personal.length > 0) {
        sideEffects.push([
          'action/save',
          ['transactionOrder', 'personal'],
          [tx.id, ...orders.personal],
        ]);
      }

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
    };

    const id = setInterval(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [meId, dispatch]);

  return null;
}
