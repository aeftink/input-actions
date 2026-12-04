'use server';

import { redirect } from 'next/navigation';
import {
  loginByUsername,
  signupNewUser,
} from '@/lib/server/backend';
import { clearSession, writeSession } from '@/lib/server/session';

/** Login action. Returns `{ error }` on failure; redirects on success. */
export async function loginAction(formData: FormData): Promise<{ error?: string }> {
  const username = String(formData.get('username') ?? '').trim();
  if (!username) return { error: 'Username required' };
  // Demo: any password accepted for a seeded username.
  const user = await loginByUsername(username);
  if (!user) return { error: `No user '${username}'` };
  await writeSession(user.id);
  redirect('/feed');
}

/** Signup action. Returns `{ error }` on failure; redirects on success. */
export async function signupAction(
  formData: FormData,
): Promise<{ error?: string }> {
  const username = String(formData.get('username') ?? '').trim();
  const firstName = String(formData.get('firstName') ?? '').trim();
  const lastName = String(formData.get('lastName') ?? '').trim();

  if (username.length < 3) return { error: 'Username must be at least 3 characters' };
  if (!firstName || !lastName) return { error: 'Name fields required' };

  const result = await signupNewUser({ username, firstName, lastName });
  if ('error' in result) return { error: result.error };
  await writeSession(result.id);
  redirect('/feed');
}

/** Logout. Clears cookie and redirects. */
export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect('/login');
}
