'use client';

import Link from 'next/link';
import {
  useAsyncOperation,
  useBoundActions,
  useStore,
} from '@input-actions/core';
import { useTimeAgo } from '@input-actions/timers';
import {
  formatMoney,
  prepareTxRow,
  shallowEqualTxRow,
  shallowIdArrayEqual,
} from '@/lib/prepare';
import type { AppState, FeedTab } from '@/lib/types';

const TABS: { id: FeedTab; label: string }[] = [
  { id: 'public', label: 'Public' },
  { id: 'contacts', label: 'Contacts' },
  { id: 'personal', label: 'Mine' },
];

export default function FeedClient() {
  const tab = useStore<AppState, FeedTab>((s) => s.feedTab);
  const ids = useStore<AppState, string[]>(
    (s) => s.transactionOrder[s.feedTab],
    shallowIdArrayEqual,
  );
  const op = useAsyncOperation(`feed-${tab}`, { clearOnUnmount: false });
  const reachedEnd =
    (op.data as { reachedEnd?: boolean } | undefined)?.reachedEnd ?? false;

  const searchQuery = useStore<AppState, string>((s) => s.search.query);
  const searchResults = useStore<AppState, string[]>(
    (s) => s.search.results,
    shallowIdArrayEqual,
  );
  const searchOp = useAsyncOperation('search', { clearOnUnmount: false });
  const isSearching = searchQuery.trim().length > 0;
  const visibleIds = isSearching ? searchResults : ids;

  const moreH = useBoundActions('feed.loadMore', {
    tab,
    lastId: ids[ids.length - 1] ?? '',
  });

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>Transactions</h2>
        <FeedTabs activeTab={tab} />
      </header>

      <SearchBar />

      {!isSearching && visibleIds.length === 0 && op.isLoading && (
        <p className="hint">Loading…</p>
      )}
      {!isSearching && visibleIds.length === 0 && !op.isLoading && (
        <p className="hint">No transactions yet.</p>
      )}
      {isSearching && visibleIds.length === 0 && !searchOp.isLoading && (
        <p className="hint">No matches for "{searchQuery}".</p>
      )}

      <ul className="tx-list">
        {visibleIds.map((id) => (
          <TxRow key={id} txId={id} />
        ))}
      </ul>

      {!isSearching && visibleIds.length > 0 && !reachedEnd && (
        <button
          className="ghost feed__load-more"
          onClick={() => moreH.onClick?.()}
          disabled={op.isLoading}
        >
          {op.isLoading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}

function FeedTabs({ activeTab }: { activeTab: FeedTab }) {
  return (
    <div className="feed-tabs">
      {TABS.map((t) => (
        <TabButton
          key={t.id}
          tab={t.id}
          label={t.label}
          active={t.id === activeTab}
        />
      ))}
    </div>
  );
}

function TabButton({
  tab,
  label,
  active,
}: {
  tab: FeedTab;
  label: string;
  active: boolean;
}) {
  const h = useBoundActions('feed.tab', { tab });
  return (
    <button
      type="button"
      className={active ? 'tab active' : 'tab'}
      onClick={() => h.onSelect?.()}
    >
      {label}
    </button>
  );
}

function SearchBar() {
  const query = useStore<AppState, string>((s) => s.search.query);
  const op = useAsyncOperation('search', { clearOnUnmount: false });
  const inputH = useBoundActions('search.input');
  const clearH = useBoundActions('search.clear');
  return (
    <div className="search-bar">
      <input
        type="search"
        value={query}
        onChange={inputH.onChange}
        placeholder="Search transactions by note, amount, or party…"
      />
      {op.isLoading && <span className="hint-small">searching…</span>}
      {query && !op.isLoading && (
        <button
          type="button"
          className="ghost"
          onClick={() => clearH.onClick?.()}
        >
          Clear
        </button>
      )}
    </div>
  );
}

function TxRow({ txId }: { txId: string }) {
  const row = useStore(
    (s: AppState) => prepareTxRow(s, txId),
    shallowEqualTxRow,
  );
  const likeH = useBoundActions('tx.like', {
    id: txId,
    currentlyLiked: row?.likedByMe ?? false,
    currentCount: row?.likeCount ?? 0,
  });

  if (!row) return null;

  const isRequest = row.kind === 'request';
  const verb = isRequest ? 'requested' : 'paid';

  return (
    <li className="tx-row">
      <Link href={`/transactions/${row.id}`} className="tx-row__main">
        <span className="avatar" style={{ background: row.sender.avatarColor }}>
          {row.sender.firstName.charAt(0)}
        </span>
        <div className="tx-row__body">
          <span className="tx-row__title">
            <strong>{row.senderName}</strong> {verb}{' '}
            <strong>{row.receiverName}</strong>
          </span>
          <span className="tx-row__note">{row.note}</span>
          <RelativeTime
            createdAt={row.createdAt}
            pending={row.status === 'pending'}
          />
        </div>
        <span className={`tx-row__amount ${isRequest ? 'request' : ''}`}>
          {isRequest ? '+' : '−'}
          {formatMoney(row.amountCents)}
        </span>
      </Link>
      <div className="tx-row__meta">
        <button
          type="button"
          className={row.likedByMe ? 'icon liked' : 'icon'}
          onClick={() => likeH.onClick?.()}
          aria-label="Like"
        >
          ♥ {row.likeCount}
        </button>
        <span className="hint-small">{row.commentCount} 💬</span>
      </div>
    </li>
  );
}

function RelativeTime({
  createdAt,
  pending,
}: {
  createdAt: number;
  pending: boolean;
}) {
  const ago = useTimeAgo(createdAt);
  return (
    <span className="hint-small">
      {ago}
      {pending && ' · pending'}
    </span>
  );
}
