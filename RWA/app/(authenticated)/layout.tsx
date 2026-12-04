import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import AppProviders from '@/components/AppProviders';
import IncomingTickerWatch from '@/components/IncomingTickerWatch';
import NotificationsPanel from '@/components/NotificationsPanel';
import OfferBanner from '@/components/OfferBanner';
import OfferExpiryWatch from '@/components/OfferExpiryWatch';
import TopBar from '@/components/TopBar';
import { pageFeed } from '@/lib/server/backend';
import { readSession } from '@/lib/server/session';
import type { InitialAppData } from '@/lib/types';

/**
 * Authenticated route group layout. Runs server-side on every request:
 *   1. Read the session cookie; redirect to /login if missing.
 *   2. Fetch the user's personal feed as initial data.
 *   3. Build the InitialAppData payload that the client AppProviders
 *      will hydrate the store from.
 *   4. Render the shell (TopBar, banner, ticker, panels) wrapped in
 *      AppProviders so all descendants have store + bindings + handlers.
 *
 * Auth state is the cookie. The client store mirrors `currentUserId` for
 * convenience but is not the source of truth — a stolen client state
 * couldn't bypass the cookie gate that runs on every Server Action.
 */
export default async function AuthenticatedLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await readSession();
  if (!user) redirect('/login');

  const feed = pageFeed(user.id, 'personal', null, 5);

  // 10-minute Send Bonus from page-load time. The server stamps the
  // expiry; client takes over the countdown via useCountdown.
  const offerExpiresAt = Date.now() + 10 * 60 * 1000;

  const usersById: InitialAppData['users'] = { [user.id]: user };
  for (const u of feed.users) usersById[u.id] = u;
  const transactionsById: InitialAppData['transactions'] = {};
  for (const t of feed.transactions) transactionsById[t.id] = t;

  const initialData: InitialAppData = {
    currentUser: user,
    users: usersById,
    feed: { tab: 'personal', ids: feed.ids, reachedEnd: feed.reachedEnd },
    transactions: transactionsById,
    bankAccounts: {},
    offer: { expiresAt: offerExpiresAt },
  };

  return (
    <AppProviders initialData={initialData}>
      <div className="app">
        <TopBar />
        <OfferBanner />
        <OfferExpiryWatch />
        <IncomingTickerWatch />
        <main className="content">{children}</main>
        <NotificationsPanel />
      </div>
    </AppProviders>
  );
}
