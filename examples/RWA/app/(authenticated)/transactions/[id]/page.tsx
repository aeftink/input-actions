import { notFound } from 'next/navigation';
import { HydrateStore } from '@input-actions/core';
import { getTransaction, listUsers } from '@/lib/server/backend';
import DetailClient from './DetailClient';
import type { Action } from '@input-actions/core';

/**
 * Transaction detail. Server fetches the record + the involved users and
 * seeds them into the store via <HydrateStore> before the client tree
 * renders. The client takes only the txId — the data is already there.
 */
export default async function TransactionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tx = getTransaction(id);
  if (!tx) notFound();

  const users = listUsers().filter(
    (u) => u.id === tx.senderId || u.id === tx.receiverId,
  );

  const hydrate: Action[] = [
    [
      'action/batch',
      [
        ...users.map(
          (u): Action => ['action/save', ['users', u.id], u],
        ),
        ['action/save', ['transactions', tx.id], tx],
      ],
    ],
  ];

  return (
    <HydrateStore actions={hydrate}>
      <DetailClient id={tx.id} />
    </HydrateStore>
  );
}
