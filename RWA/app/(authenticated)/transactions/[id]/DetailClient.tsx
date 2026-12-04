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
} from '@/lib/prepare';
import type { AppState, Transaction } from '@/lib/types';

/**
 * Transaction detail view. The page's <HydrateStore> wrapper has already
 * seeded the tx record and its involved users into the store; this
 * component just reads them. Likes/comments dispatch through
 * input-actions handlers that wrap Server Actions.
 */
export default function DetailClient({ id }: { id: string }) {
  return <DetailView id={id} />;
}

function DetailView({ id }: { id: string }) {
  const row = useStore(
    (s: AppState) => prepareTxRow(s, id),
    shallowEqualTxRow,
  );
  const tx = useStore<AppState, Transaction | undefined>(
    (s) => s.transactions[id],
  );
  const draft = useStore<AppState, string>((s) => s.commentDraft);

  const likeH = useBoundActions('tx.like', {
    id,
    currentlyLiked: row?.likedByMe ?? false,
    currentCount: row?.likeCount ?? 0,
  });
  const draftH = useBoundActions('comment.draft');
  const submitH = useBoundActions('comment.submit', { txId: id });
  const commentOp = useAsyncOperation(`comment-${id}`, {
    clearOnUnmount: false,
  });

  if (!row || !tx) {
    return (
      <div className="screen">
        <p className="hint">Loading…</p>
      </div>
    );
  }

  const isRequest = row.kind === 'request';

  return (
    <div className="screen">
      <header className="screen-header">
        <Link href="/feed" className="ghost">
          ← Back
        </Link>
      </header>

      <section className="detail-card">
        <div className="detail-card__title">
          <strong>{row.senderName}</strong> {isRequest ? 'requested' : 'paid'}{' '}
          <strong>{row.receiverName}</strong>
        </div>
        <div className="detail-card__amount">
          {isRequest ? '+' : '−'}
          {formatMoney(row.amountCents)}
        </div>
        <div className="detail-card__note">{row.note}</div>
        <RelativeTime
          createdAt={row.createdAt}
          pending={row.status === 'pending'}
        />
        <div className="detail-card__actions">
          <button
            type="button"
            className={row.likedByMe ? 'icon liked' : 'icon'}
            onClick={() => likeH.onClick?.()}
          >
            ♥ {row.likeCount}
          </button>
          <span className="hint-small">{row.commentCount} comments</span>
        </div>
      </section>

      <section className="comments">
        <h3>Comments</h3>
        {tx.comments.length === 0 && (
          <p className="hint-small">No comments yet — be the first.</p>
        )}
        <ul className="comment-list">
          {tx.comments.map((c) => (
            <CommentRow key={c.id} comment={c} />
          ))}
        </ul>
        <div className="comment-composer">
          <input
            type="text"
            value={draft}
            placeholder="Add a comment…"
            onChange={draftH.onChange}
            disabled={commentOp.isLoading}
          />
          <button
            type="button"
            onClick={() => submitH.onClick?.()}
            disabled={!draft.trim() || commentOp.isLoading}
          >
            {commentOp.isLoading ? 'Posting…' : 'Post'}
          </button>
        </div>
      </section>
    </div>
  );
}

function CommentRow({
  comment,
}: {
  comment: AppState['transactions'][string]['comments'][number];
}) {
  const author = useStore<AppState, AppState['users'][string] | undefined>(
    (s) => s.users[comment.authorId],
  );
  const ago = useTimeAgo(comment.createdAt);
  return (
    <li className="comment">
      <span
        className="avatar avatar--sm"
        style={{ background: author?.avatarColor ?? '#888' }}
      >
        {author?.firstName.charAt(0) ?? '?'}
      </span>
      <div className="comment__body">
        <span className="hint-small">
          <strong>{author?.firstName ?? 'Unknown'}</strong> · {ago}
        </span>
        <span>{comment.text}</span>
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
    <div className="hint-small">
      {ago}
      {pending && ' · pending'}
    </div>
  );
}
