import { listUsers } from '@/lib/server/backend';
import { readSession } from '@/lib/server/session';
import NewTxClient from './NewTxClient';

/**
 * Server prefetches the contact list (other users) so the recipient
 * step renders instantly without a client-side fetch. The wizard FSM
 * + multi-step form are client-only — they need the action vocabulary.
 */
export default async function NewTransactionPage() {
  const session = await readSession();
  // Layout already redirects unauthenticated, but TypeScript can't see
  // that — the optional chaining keeps it happy.
  const meId = session?.id ?? '';
  const contacts = listUsers().filter((u) => u.id !== meId);

  return <NewTxClient contacts={contacts} />;
}
