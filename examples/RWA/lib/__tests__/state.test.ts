import { describe, expect, test } from 'vitest';
import { buildInitialState } from '../state';
import { makeInitialData, makeTx, makeUser } from './fixtures';

describe('buildInitialState', () => {
  test('mirrors hydrated maps and currentUserId', () => {
    const me = makeUser({ id: 'u-1' });
    const data = makeInitialData({
      currentUser: me,
      users: { 'u-1': me },
      bankAccounts: { 'b-1': { id: 'b-1', userId: 'u-1', bankName: 'X', accountLast4: '1', routingLast4: '2' } },
      transactions: { 't-1': makeTx() },
    });
    const state = buildInitialState(data);
    expect(state.currentUserId).toBe('u-1');
    expect(state.users).toBe(data.users);
    expect(state.bankAccounts).toBe(data.bankAccounts);
    expect(state.transactions).toBe(data.transactions);
  });

  test('seeds the personal feed only when the hydrated tab is personal', () => {
    const personal = buildInitialState(
      makeInitialData({ feed: { tab: 'personal', ids: ['t-1', 't-2'], reachedEnd: false } }),
    );
    expect(personal.transactionOrder).toEqual({
      public: [],
      contacts: [],
      personal: ['t-1', 't-2'],
    });

    const publicTab = buildInitialState(
      makeInitialData({ feed: { tab: 'public', ids: ['t-9'], reachedEnd: false } }),
    );
    expect(publicTab.transactionOrder.personal).toEqual([]);
    expect(publicTab.transactionOrder.public).toEqual([]);
    expect(publicTab.feedTab).toBe('public');
  });

  test('initializes neutral defaults for UI slices', () => {
    const state = buildInitialState(makeInitialData());
    expect(state.search).toEqual({ query: '', results: [] });
    expect(state.commentDraft).toBe('');
    expect(state.bankForm).toEqual({ bankName: '', account: '', routing: '' });
    expect(state.notifications).toEqual([]);
    expect(state._async).toEqual({});
  });

  test('starts the new-tx FSM at idle with empty draft fields', () => {
    const state = buildInitialState(makeInitialData());
    expect(state.draft).toEqual({
      mode: 'idle',
      kind: 'pay',
      recipientId: '',
      amount: '',
      note: '',
      completedId: null,
    });
  });

  test('passes through the offer expiry from the server', () => {
    const state = buildInitialState(
      makeInitialData({ offer: { expiresAt: 123_456 } }),
    );
    expect(state.offer.expiresAt).toBe(123_456);
  });
});
