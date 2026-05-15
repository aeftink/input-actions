import { useBoundActions, useStore } from '@input-actions/core';
import { formatMoney } from '../prepare';
import type { AppState, User } from '../types';

/**
 * Header with navigation + the user's balance. Navigation is a single
 * bound id `nav.go` whose handlers route to the various top-level views.
 * The balance updates live as the user pays / receives — selectors keep
 * the read narrow so unrelated state mutations don't re-render here.
 */
export default function TopBar() {
  const me = useStore<AppState, User | null>((s) =>
    s.currentUserId ? s.users[s.currentUserId] : null,
  );
  const view = useStore<AppState, AppState['view']>((s) => s.view);
  const nav = useBoundActions('nav.go');
  const auth = useBoundActions('auth.controls');

  if (!me) return null;

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <span className="topbar__logo">RWA</span>
        <nav className="topbar__nav">
          <button
            className={view === 'feed' ? 'tab active' : 'tab'}
            onClick={() => nav.onFeed?.()}
          >
            Feed
          </button>
          <button
            className={view === 'banks' ? 'tab active' : 'tab'}
            onClick={() => nav.onBanks?.()}
          >
            Banks
          </button>
        </nav>
      </div>
      <div className="topbar__right">
        <button className="primary" onClick={() => nav.onNew?.()}>
          + New
        </button>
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
        {auth.onLogout && (
          <button
            className="ghost"
            onClick={() => auth.onLogout?.()}
            aria-label="Sign out"
          >
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}
