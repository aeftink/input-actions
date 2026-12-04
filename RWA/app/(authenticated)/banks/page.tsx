import { HydrateStore, type Action } from '@input-actions/core';
import { getBanksForUser } from '@/lib/server/backend';
import { readSession } from '@/lib/server/session';
import BanksClient from './BanksClient';

/**
 * Banks page. Server prefetches the user's bank accounts and seeds them
 * into the store via <HydrateStore> before the client tree renders. Add
 * and delete are client dispatches that route through Server Actions.
 */
export default async function BanksPage() {
  const session = await readSession();
  const banks = session ? getBanksForUser(session.id) : [];
  return (
    <HydrateStore
      actions={[
        [
          'action/batch',
          banks.map(
            (b): Action => ['action/save', ['bankAccounts', b.id], b],
          ),
        ],
      ]}
    >
      <BanksClient />
    </HydrateStore>
  );
}
