'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTransition } from 'react';
import { useStore } from '@input-actions/core';
import { logoutAction } from '@/app/(authenticated)/actions';
import { formatMoney } from '@/lib/prepare';
import type { AppState, User } from '@/lib/types';

/**
 * Header. Reads the current user from the input-actions store (mirrored
 * from the server session at SSR time) — narrow selector keeps re-renders
 * scoped. Logout calls a Server Action which clears the cookie and
 * redirects.
 */
export default function TopBar() {
  const me = useStore<AppState, User | null>((s) =>
    s.currentUserId ? s.users[s.currentUserId] : null,
  );
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  if (!me) return null;

  const activeFeed = pathname === '/feed' || pathname.startsWith('/feed');
  const activeBanks = pathname.startsWith('/banks');

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <span className="topbar__logo">RWA</span>
        <nav className="topbar__nav">
          <Link
            href="/feed"
            className={`tab${activeFeed ? ' active' : ''}`}
          >
            Feed
          </Link>
          <Link
            href="/banks"
            className={`tab${activeBanks ? ' active' : ''}`}
          >
            Banks
          </Link>
        </nav>
      </div>
      <div className="topbar__right">
        <Link href="/transactions/new" className="primary tab-link">
          + New
        </Link>
        <div className="topbar__balance">
          <span className="hint-small">Balance</span>
          <strong>{formatMoney(me.balanceCents)}</strong>
        </div>
        <div
          className="topbar__avatar"
          style={{ background: me.avatarColor }}
          aria-label={me.username}
        >
          {me.firstName.charAt(0)}
        </div>
        <form
          action={() => {
            startTransition(async () => {
              await logoutAction();
            });
          }}
        >
          <button type="submit" className="ghost" disabled={pending}>
            {pending ? 'Signing out…' : 'Sign out'}
          </button>
        </form>
      </div>
    </header>
  );
}
