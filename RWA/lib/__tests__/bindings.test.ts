import { describe, expect, test } from 'vitest';
import { appBindings } from '../bindings';

// Bindings are pure data: each entry maps an event name to either an
// array of action tuples OR a factory that takes params and returns one.
// We can therefore assert the exact tuples your UI will dispatch — no
// rendering required, no callbacks to spy on. This is the headline benefit
// of "actions as data."

// Mirrors core's internal resolveBinding — function form gets called with
// params, static form is returned as-is.
function resolve(binding: any, params?: unknown) {
  return typeof binding === 'function' ? binding(params) : binding;
}

const b: any = appBindings;

describe('feed bindings', () => {
  test('feed.tab(onSelect) saves the tab and fetches its feed with prevent strategy', () => {
    expect(resolve(b['feed.tab'].onSelect, { tab: 'contacts' })).toEqual([
      ['action/save', ['feedTab'], 'contacts'],
      ['action/async', 'feed-contacts', 'fetchFeed', { strategy: 'prevent' }, 'contacts', null],
    ]);
  });

  test('feed.loadMore(onClick) passes the cursor as the second handler arg', () => {
    expect(
      resolve(b['feed.loadMore'].onClick, { tab: 'public', lastId: 't-42' }),
    ).toEqual([
      ['action/async', 'feed-public', 'fetchFeed', { strategy: 'prevent' }, 'public', 't-42'],
    ]);
  });
});

describe('search bindings', () => {
  test('search.input(onChange) writes the field and debounces an async search', () => {
    // Static form — already an array, no factory call.
    expect(b['search.input'].onChange).toEqual([
      ['action/save', ['search', 'query'], 'event/target.value'],
      ['action/async-debounce', 'search', 'searchTransactions', 200, 'event/target.value'],
    ]);
  });

  test('search.clear(onClick) resets both query and results in one dispatch', () => {
    expect(b['search.clear'].onClick).toEqual([
      ['action/save', ['search', 'query'], ''],
      ['action/save', ['search', 'results'], []],
    ]);
  });
});

describe('tx.like — optimistic update + async-prevent', () => {
  test('toggling on increments the count and writes likedByMe=true before async fires', () => {
    expect(
      resolve(b['tx.like'].onClick, {
        id: 't-1',
        currentlyLiked: false,
        currentCount: 4,
      }),
    ).toEqual([
      ['action/save', ['transactions', 't-1', 'likedByMe'], true],
      ['action/save', ['transactions', 't-1', 'likeCount'], 5],
      ['action/async-prevent', 'like-t-1', 'likeTransaction', 't-1'],
    ]);
  });

  test('toggling off decrements but floors at zero (guards against optimistic underflow)', () => {
    expect(
      resolve(b['tx.like'].onClick, {
        id: 't-1',
        currentlyLiked: true,
        currentCount: 0,
      }),
    ).toEqual([
      ['action/save', ['transactions', 't-1', 'likedByMe'], false],
      ['action/save', ['transactions', 't-1', 'likeCount'], 0],
      ['action/async-prevent', 'like-t-1', 'likeTransaction', 't-1'],
    ]);
  });
});

describe('comment bindings', () => {
  test('comment.draft(onChange) writes the text input', () => {
    expect(b['comment.draft'].onChange).toEqual([
      ['action/save', ['commentDraft'], 'event/target.value'],
    ]);
  });

  test('comment.submit(onClick) fires async-prevent keyed per tx', () => {
    expect(resolve(b['comment.submit'].onClick, { txId: 't-1' })).toEqual([
      ['action/async-prevent', 'comment-t-1', 'addComment', 't-1'],
    ]);
  });
});

describe('new-tx draft bindings', () => {
  test('newtx.kind writes the draft kind', () => {
    expect(resolve(b['newtx.kind'].onSelect, { kind: 'request' })).toEqual([
      ['action/save', ['draft', 'kind'], 'request'],
    ]);
  });

  test('newtx.amount and newtx.note extract from event target', () => {
    expect(b['newtx.amount'].onChange).toEqual([
      ['action/save', ['draft', 'amount'], 'event/target.value'],
    ]);
    expect(b['newtx.note'].onChange).toEqual([
      ['action/save', ['draft', 'note'], 'event/target.value'],
    ]);
  });

  test('newtx.recipient writes the recipient id', () => {
    expect(resolve(b['newtx.recipient'].onSelect, { id: 'u-2' })).toEqual([
      ['action/save', ['draft', 'recipientId'], 'u-2'],
    ]);
  });
});

describe('newtx.wizard — machine-rooted bindings', () => {
  const wizard = b['newtx.wizard'];

  test('is bound to the draft machine', () => {
    expect(wizard.machine).toBe('draft');
  });

  test('amount mode advances to recipient on next', () => {
    expect(wizard.modes.amount.onNext).toEqual([
      ['machine/transition', 'draft', 'recipient'],
    ]);
  });

  test('recipient mode can step back to amount or forward to review', () => {
    expect(wizard.modes.recipient.onBack).toEqual([
      ['machine/transition', 'draft', 'amount'],
    ]);
    expect(wizard.modes.recipient.onNext).toEqual([
      ['machine/transition', 'draft', 'review'],
    ]);
  });

  test('review mode confirms into submitting', () => {
    expect(wizard.modes.review.onConfirm).toEqual([
      ['machine/transition', 'draft', 'submitting'],
    ]);
  });

  test('failed mode retry clears the async slot and re-enters submitting', () => {
    expect(wizard.modes.failed.onRetry).toEqual([
      ['action/save', ['_async', 'create-tx'], undefined],
      ['machine/transition', 'draft', 'submitting'],
    ]);
  });
});

describe('bank bindings', () => {
  test('bank.form.* binds each input to its draft path', () => {
    expect(b['bank.form.name'].onChange).toEqual([
      ['action/save', ['bankForm', 'bankName'], 'event/target.value'],
    ]);
    expect(b['bank.form.account'].onChange).toEqual([
      ['action/save', ['bankForm', 'account'], 'event/target.value'],
    ]);
    expect(b['bank.form.routing'].onChange).toEqual([
      ['action/save', ['bankForm', 'routing'], 'event/target.value'],
    ]);
  });

  test('bank.add prevents the form submit then fires the async', () => {
    expect(b['bank.add'].onClick).toEqual([
      ['action/event', 'event/preventDefault'],
      ['action/async-prevent', 'bank-add', 'addBank'],
    ]);
  });

  test('bank.delete fires async-prevent keyed per bank id', () => {
    expect(resolve(b['bank.delete'].onClick, { id: 'b-1' })).toEqual([
      ['action/async-prevent', 'bank-del-b-1', 'deleteBank', 'b-1'],
    ]);
  });
});

describe('notification.dismiss', () => {
  test('replaces the notifications array with the filtered remainder', () => {
    const all = [
      { id: 'n-1', kind: 'info', text: 'a', createdAt: 0, expiresAt: 0 },
      { id: 'n-2', kind: 'error', text: 'b', createdAt: 0, expiresAt: 0 },
      { id: 'n-3', kind: 'success', text: 'c', createdAt: 0, expiresAt: 0 },
    ];
    expect(
      resolve(b['notification.dismiss'].onClick, { id: 'n-2', all }),
    ).toEqual([
      ['action/save', ['notifications'], [all[0], all[2]]],
    ]);
  });
});
