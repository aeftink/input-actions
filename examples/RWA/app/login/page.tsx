import { redirect } from 'next/navigation';
import { readSession } from '@/lib/server/session';
import AuthScreen from './AuthScreen';

/**
 * Login page. Server-side: if the user already has a session, send them
 * to /feed. Otherwise render the auth screen (a Client Component that
 * holds the local form state and calls Server Actions on submit).
 */
export default async function LoginPage() {
  const session = await readSession();
  if (session) redirect('/feed');
  return <AuthScreen />;
}
