import { redirect } from 'next/navigation';
import { readSession } from '@/lib/server/session';

/**
 * Root route. Server reads the session cookie and redirects accordingly —
 * authenticated users land on /feed, everyone else on /login. No client
 * code runs for this; the redirect is part of the HTTP response.
 */
export default async function RootPage() {
  const session = await readSession();
  if (session) {
    redirect('/feed');
  }
  redirect('/login');
}
