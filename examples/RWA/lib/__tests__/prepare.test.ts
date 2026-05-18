import { describe, expect, test } from 'vitest';
import {
  formatMoney,
  prepareContacts,
  prepareNewTxGate,
  prepareTxRow,
  shallowEqualTransaction,
  shallowEqualTxRow,
  shallowEqualUsers,
  shallowIdArrayEqual,
} from '../prepare';
import { makeState, makeTx, makeUser } from './fixtures';

describe('formatMoney', () => {
  test('positive', () => {
    expect(formatMoney(1234)).toBe('$12.34');
  });

  test('zero', () => {
    expect(formatMoney(0)).toBe('$0.00');
  });

  test('negative uses unicode minus, not hyphen', () => {
    expect(formatMoney(-500)).toBe('−$5.00');
  });

  test('rounds to two decimals', () => {
    // 99 cents formats as $0.99 (no scientific notation, no rounding drama)
    expect(formatMoney(99)).toBe('$0.99');
  });
});

describe('prepareTxRow', () => {
  test('returns undefined when the tx is missing', () => {
    const state = makeState();
    expect(prepareTxRow(state, 'nope')).toBeUndefined();
  });

  test('returns undefined when sender or receiver is missing', () => {
    const tx = makeTx({ senderId: 'u-ghost' });
    const state = makeState({ transactions: { [tx.id]: tx } });
    expect(prepareTxRow(state, tx.id)).toBeUndefined();
  });

  test('substitutes "You" for sender and "you" for receiver when current user matches', () => {
    const tx = makeTx({ senderId: 'u-1', receiverId: 'u-2' });
    const state = makeState({ transactions: { [tx.id]: tx } });
    const row = prepareTxRow(state, tx.id)!;
    expect(row.senderName).toBe('You');
    expect(row.receiverName).toBe('Skyler');
  });

  test('uses firstName when current user is not part of the tx', () => {
    const other = makeUser({ id: 'u-3', firstName: 'Hank' });
    const tx = makeTx({ senderId: 'u-2', receiverId: 'u-3' });
    const state = makeState({
      users: { 'u-1': makeUser(), 'u-2': makeUser({ id: 'u-2', firstName: 'Skyler' }), 'u-3': other },
      transactions: { [tx.id]: tx },
    });
    const row = prepareTxRow(state, tx.id)!;
    expect(row.senderName).toBe('Skyler');
    expect(row.receiverName).toBe('Hank');
  });

  test('exposes commentCount from the underlying comments array', () => {
    const tx = makeTx({
      comments: [
        { id: 'c-1', authorId: 'u-1', text: 'a', createdAt: 0 },
        { id: 'c-2', authorId: 'u-2', text: 'b', createdAt: 0 },
      ],
    });
    const state = makeState({ transactions: { [tx.id]: tx } });
    expect(prepareTxRow(state, tx.id)!.commentCount).toBe(2);
  });
});

describe('prepareContacts', () => {
  test('returns [] when there is no current user', () => {
    const state = makeState({ currentUserId: null });
    expect(prepareContacts(state)).toEqual([]);
  });

  test('falls back to all other users when the current user has no transactions', () => {
    const state = makeState();
    const contacts = prepareContacts(state);
    expect(contacts.map((u) => u.id)).toEqual(['u-2']);
  });

  test('derives contacts from past tx participants, excluding self', () => {
    const me = makeUser({ id: 'u-1' });
    const u2 = makeUser({ id: 'u-2', firstName: 'Skyler' });
    const u3 = makeUser({ id: 'u-3', firstName: 'Hank' });
    const u4 = makeUser({ id: 'u-4', firstName: 'Marie' });
    const state = makeState({
      users: { 'u-1': me, 'u-2': u2, 'u-3': u3, 'u-4': u4 },
      transactions: {
        't-1': makeTx({ id: 't-1', senderId: 'u-1', receiverId: 'u-2' }),
        't-2': makeTx({ id: 't-2', senderId: 'u-3', receiverId: 'u-1' }),
        // u-4 not involved with me
        't-3': makeTx({ id: 't-3', senderId: 'u-2', receiverId: 'u-4' }),
      },
    });
    const ids = prepareContacts(state).map((u) => u.id).sort();
    expect(ids).toEqual(['u-2', 'u-3']);
  });
});

describe('prepareNewTxGate', () => {
  test('amount mode blocks until amount is valid', () => {
    const state = makeState({
      draft: { ...makeState().draft, mode: 'amount', amount: '' },
    });
    expect(prepareNewTxGate(state)).toEqual({
      canAdvance: false,
      blocker: 'Enter a valid amount.',
    });
  });

  test('amount mode advances once amount parses positive', () => {
    const state = makeState({
      draft: { ...makeState().draft, mode: 'amount', amount: '12.50' },
    });
    expect(prepareNewTxGate(state)).toEqual({ canAdvance: true });
  });

  test('recipient mode requires a recipientId', () => {
    const state = makeState({
      draft: { ...makeState().draft, mode: 'recipient', recipientId: '' },
    });
    expect(prepareNewTxGate(state)).toEqual({
      canAdvance: false,
      blocker: 'Pick a recipient.',
    });
  });

  test('review mode always advances', () => {
    const state = makeState({
      draft: { ...makeState().draft, mode: 'review' },
    });
    expect(prepareNewTxGate(state)).toEqual({ canAdvance: true });
  });

  test('idle and other modes do not advance', () => {
    const state = makeState({ draft: { ...makeState().draft, mode: 'idle' } });
    expect(prepareNewTxGate(state).canAdvance).toBe(false);
  });
});

describe('equality helpers', () => {
  test('shallowEqualTxRow short-circuits on referential equality and detects field changes', () => {
    const a = {
      id: 't-1',
      amountCents: 100,
      note: 'x',
      kind: 'pay',
      status: 'pending',
      createdAt: 0,
      likedByMe: false,
      likeCount: 0,
      commentCount: 0,
      sender: makeUser(),
      receiver: makeUser({ id: 'u-2' }),
      senderName: 'a',
      receiverName: 'b',
    } as const;
    expect(shallowEqualTxRow(a, a)).toBe(true);
    expect(shallowEqualTxRow(a, { ...a, likeCount: 1 })).toBe(false);
    expect(shallowEqualTxRow(undefined, a)).toBe(false);
  });

  test('shallowEqualUsers compares id and balance pairwise', () => {
    const a = [makeUser({ balanceCents: 100 })];
    const b = [makeUser({ balanceCents: 100 })];
    const c = [makeUser({ balanceCents: 200 })];
    expect(shallowEqualUsers(a, b)).toBe(true);
    expect(shallowEqualUsers(a, c)).toBe(false);
    expect(shallowEqualUsers(a, [])).toBe(false);
  });

  test('shallowEqualTransaction ignores fields that do not affect UI', () => {
    const t1 = makeTx({ note: 'old' });
    const t2 = makeTx({ note: 'new' });
    expect(shallowEqualTransaction(t1, t2)).toBe(true);
    expect(shallowEqualTransaction(t1, { ...t1, likeCount: 99 })).toBe(false);
  });

  test('shallowIdArrayEqual checks length and order', () => {
    expect(shallowIdArrayEqual(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(shallowIdArrayEqual(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(shallowIdArrayEqual(['a'], ['a', 'b'])).toBe(false);
  });
});
