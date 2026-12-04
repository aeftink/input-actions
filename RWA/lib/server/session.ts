// SERVER-ONLY session helpers. Cookie-based — a single httpOnly cookie
// holds the user id. For a real app you'd swap this for a signed JWT,
// session store, or NextAuth — the surface stays the same.

import 'server-only';
import { cookies } from 'next/headers';
import { getUser } from './backend';
import type { User } from '../types';

const COOKIE = 'rwa_uid';
const ONE_WEEK_SECONDS = 60 * 60 * 24 * 7;

/** Returns the session-bound user, or null. */
export async function readSession(): Promise<User | null> {
  const store = await cookies();
  const uid = store.get(COOKIE)?.value;
  if (!uid) return null;
  return getUser(uid);
}

/** Set the session cookie. Called from a Server Action after login/signup. */
export async function writeSession(userId: string): Promise<void> {
  const store = await cookies();
  store.set(COOKIE, userId, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ONE_WEEK_SECONDS,
  });
}

/** Clear the cookie. Called from logout. */
export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE);
}
