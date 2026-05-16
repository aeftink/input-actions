import { defineBindings } from '@input-actions/core';

/**
 * Every interactive behaviour in the app registered as data. The headlines:
 *
 *   `auth.controls` — machine-rooted; renders the right primary action per
 *     auth mode (Sign in / Cancel / Sign out).
 *
 *   `newtx.wizard` — machine-rooted; renders next/back/cancel/retry per
 *     new-transaction mode. Submitting has no controls — the in-flight
 *     async closes the cycle via action/async-prevent's onSuccess/onError.
 *
 *   `tx.like` — factory binding. Optimistic toggle dispatched at the call
 *     site; handler reverts on error.
 */
export const appBindings = defineBindings({
  /* ---------- Auth ---------- */
  'auth.controls': {
    machine: 'auth',
    modes: {
      unauthenticated: {
        // The login form's submit is wired to this id; clicking transitions
        // the FSM to signing-in, whose onEnter fires the login async.
        onSubmit: [
          ['action/event', 'event/preventDefault'],
          ['action/save', ['auth', 'error'], undefined],
          ['machine/transition', 'auth', 'signing-in'],
        ],
      },
      'signing-in': {
        // No controls — the in-flight login closes the cycle.
      },
      authenticated: {
        onLogout: [['machine/transition', 'auth', 'signing-out']],
      },
      'signing-out': {},
    },
  },

  'auth.login.username': {
    onChange: [['action/save', ['loginForm', 'username'], 'event/target.value']],
  },
  'auth.login.password': {
    onChange: [['action/save', ['loginForm', 'password'], 'event/target.value']],
  },

  /* ---------- Signup form + screen toggle ---------- */
  'auth.signup.controls': {
    onSubmit: [
      ['action/event', 'event/preventDefault'],
      ['action/save', ['auth', 'error'], undefined],
      ['machine/transition', 'auth', 'signing-up'],
    ],
  },
  'auth.signup.username': {
    onChange: [['action/save', ['signupForm', 'username'], 'event/target.value']],
  },
  'auth.signup.password': {
    onChange: [['action/save', ['signupForm', 'password'], 'event/target.value']],
  },
  'auth.signup.firstName': {
    onChange: [['action/save', ['signupForm', 'firstName'], 'event/target.value']],
  },
  'auth.signup.lastName': {
    onChange: [['action/save', ['signupForm', 'lastName'], 'event/target.value']],
  },
  'auth.screen': {
    onShowLogin: [['action/save', ['authScreen'], 'login']],
    onShowSignup: [['action/save', ['authScreen'], 'signup']],
  },

  /* ---------- Feed search ----------
   * Two async strategies demonstrated in one place: debounce coalesces
   * rapid keystrokes; the abort signal inside the handler discards
   * stale responses from the previous in-flight query.
   */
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

  /* ---------- View / navigation ---------- */
  'nav.go': {
    onFeed: [['action/save', ['view'], 'feed']],
    onBanks: [
      ['action/save', ['view'], 'banks'],
      ['action/async', 'banks', 'fetchBanks', { strategy: 'prevent' }],
    ],
    onNew: [
      ['action/save', ['view'], 'new-tx'],
      ['machine/transition', 'draft', 'amount'],
    ],
  },

  'detail.close': {
    onClick: [['action/save', ['view'], 'feed']],
  },

  /* ---------- Feed ---------- */
  'feed.tab': {
    onSelect: (p: { tab: 'public' | 'contacts' | 'personal' }) => [
      ['action/save', ['feedTab'], p.tab],
      // Strategy: prevent. Re-clicking the same tab while a fetch is in
      // flight is a no-op; switching tabs cancels nothing — each tab has
      // its own op id.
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
  'feed.open': {
    onClick: (p: { id: string }) => [
      ['action/save', ['selectedTransactionId'], p.id],
      ['action/save', ['view'], 'detail'],
      ['action/async', `tx-${p.id}`, 'fetchTransaction', 'allow', p.id],
    ],
  },

  /* ---------- Likes (optimistic) ---------- */
  'tx.like': {
    onClick: (p: { id: string; currentlyLiked: boolean; currentCount: number }) => [
      // Optimistic — toggle + adjust count immediately.
      ['action/save', ['transactions', p.id, 'likedByMe'], !p.currentlyLiked],
      [
        'action/save',
        ['transactions', p.id, 'likeCount'],
        p.currentlyLiked ? Math.max(0, p.currentCount - 1) : p.currentCount + 1,
      ],
      // Fire-and-revert: the handler reverts these on error.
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

  /* ---------- New transaction wizard ---------- */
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
        onCancel: [
          ['action/save', ['view'], 'feed'],
          ['machine/transition', 'draft', 'idle'],
        ],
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
      submitting: {
        // No controls; the async closes the cycle.
      },
      done: {
        // Auto-redirect handled by machine/delay in the FSM definition;
        // an explicit "View transaction" is the only optional control.
        onView: [['action/save', ['view'], 'detail']],
      },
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
  // Manual dismiss. Factory binding receives the id; produces a filter-out
  // dispatch that replaces the array (action/save), matching the pattern
  // used for cart-line removal elsewhere — `action/remove` filters by
  // strict equality which won't match against an object reference here.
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
