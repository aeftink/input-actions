import { defineBindings } from '@input-actions/core';

/**
 * All client-side behaviour as data. Most events route through the
 * library's async handlers (which now wrap Server Actions); a few are
 * sync state writes (form fields, search query, view toggles).
 */
export const appBindings = defineBindings({
  /* ---------- Feed ---------- */
  'feed.tab': {
    onSelect: (p: { tab: 'public' | 'contacts' | 'personal' }) => [
      ['action/save', ['feedTab'], p.tab],
      [
        'action/async',
        `feed-${p.tab}`,
        'fetchFeed',
        { strategy: 'prevent' },
        p.tab,
        null,
      ],
    ],
  },
  'feed.loadMore': {
    onClick: (p: { tab: 'public' | 'contacts' | 'personal'; lastId: string }) => [
      [
        'action/async',
        `feed-${p.tab}`,
        'fetchFeed',
        { strategy: 'prevent' },
        p.tab,
        p.lastId,
      ],
    ],
  },

  /* ---------- Search ---------- */
  'search.input': {
    onChange: [
      ['action/save', ['search', 'query'], 'event/target.value'],
      [
        'action/async-debounce',
        'search',
        'searchTransactions',
        200,
        'event/target.value',
      ],
    ],
  },
  'search.clear': {
    onClick: [
      ['action/save', ['search', 'query'], ''],
      ['action/save', ['search', 'results'], []],
    ],
  },

  /* ---------- Likes (optimistic) ---------- */
  'tx.like': {
    onClick: (p: { id: string; currentlyLiked: boolean; currentCount: number }) => [
      // Optimistic update at the dispatch site, before async fires.
      ['action/save', ['transactions', p.id, 'likedByMe'], !p.currentlyLiked],
      [
        'action/save',
        ['transactions', p.id, 'likeCount'],
        p.currentlyLiked ? Math.max(0, p.currentCount - 1) : p.currentCount + 1,
      ],
      // Async handler hits Server Action; reverts state on error.
      ['action/async-prevent', `like-${p.id}`, 'likeTransaction', p.id],
    ],
  },

  /* ---------- Comments ---------- */
  'comment.draft': {
    onChange: [['action/save', ['commentDraft'], 'event/target.value']],
  },
  'comment.submit': {
    onClick: (p: { txId: string }) => [
      ['action/async-prevent', `comment-${p.txId}`, 'addComment', p.txId],
    ],
  },

  /* ---------- New transaction draft ---------- */
  'newtx.kind': {
    onSelect: (p: { kind: 'pay' | 'request' }) => [
      ['action/save', ['draft', 'kind'], p.kind],
    ],
  },
  'newtx.amount': {
    onChange: [['action/save', ['draft', 'amount'], 'event/target.value']],
  },
  'newtx.note': {
    onChange: [['action/save', ['draft', 'note'], 'event/target.value']],
  },
  'newtx.recipient': {
    onSelect: (p: { id: string }) => [
      ['action/save', ['draft', 'recipientId'], p.id],
    ],
  },
  'newtx.wizard': {
    machine: 'draft',
    modes: {
      idle: {},
      amount: {
        onNext: [['machine/transition', 'draft', 'recipient']],
      },
      recipient: {
        onBack: [['machine/transition', 'draft', 'amount']],
        onNext: [['machine/transition', 'draft', 'review']],
      },
      review: {
        onBack: [['machine/transition', 'draft', 'recipient']],
        onConfirm: [['machine/transition', 'draft', 'submitting']],
      },
      submitting: {},
      done: {},
      failed: {
        onBack: [['machine/transition', 'draft', 'review']],
        onRetry: [
          ['action/save', ['_async', 'create-tx'], undefined],
          ['machine/transition', 'draft', 'submitting'],
        ],
      },
    },
  },

  /* ---------- Banks ---------- */
  'bank.form.name': {
    onChange: [['action/save', ['bankForm', 'bankName'], 'event/target.value']],
  },
  'bank.form.account': {
    onChange: [['action/save', ['bankForm', 'account'], 'event/target.value']],
  },
  'bank.form.routing': {
    onChange: [['action/save', ['bankForm', 'routing'], 'event/target.value']],
  },
  'bank.add': {
    onClick: [
      ['action/event', 'event/preventDefault'],
      ['action/async-prevent', 'bank-add', 'addBank'],
    ],
  },
  'bank.delete': {
    onClick: (p: { id: string }) => [
      ['action/async-prevent', `bank-del-${p.id}`, 'deleteBank', p.id],
    ],
  },

  /* ---------- Notifications ---------- */
  'notification.dismiss': {
    onClick: (p: {
      id: string;
      all: import('./types').Notification[];
    }) => [
      [
        'action/save',
        ['notifications'],
        p.all.filter((n) => n.id !== p.id),
      ],
    ],
  },
});

export type AppBindings = typeof appBindings;

// Types every useBoundActions call against this record: unknown ids, missing
// or wrong params, and handlers that don't exist become compile errors.
declare module '@input-actions/core' {
  interface Register {
    bindings: typeof appBindings;
  }
}
