import { beforeEach, describe, expect, test, vi } from 'vitest';
import { createSimpleStore } from '@input-actions/core';

// Mock the Server Actions module BEFORE importing handlers — Vitest hoists
// vi.mock so the import below resolves to these mocks.
vi.mock('@/app/(authenticated)/actions', () => ({
  fetchFeedAction: vi.fn(),
  fetchTransactionAction: vi.fn(),
  searchTransactionsAction: vi.fn(),
  toggleLikeAction: vi.fn(),
  postCommentAction: vi.fn(),
  createTransactionAction: vi.fn(),
  fetchBanksAction: vi.fn(),
  addBankAction: vi.fn(),
  removeBankAction: vi.fn(),
}));

import * as actions from '@/app/(authenticated)/actions';
import { createAsyncHandlers, notification } from '../handlers';
import { makeBank, makeInitialData, makeTx, makeUser } from './fixtures';
import { buildInitialState } from '../state';
import type { AppState } from '../types';

// The shape async handlers receive — only `signal` matters in these tests,
// but the handler functions destructure `opts` so we must pass it.
const opts = { signal: new AbortController().signal };

function newStore() {
  return createSimpleStore<AppState>(buildInitialState(makeInitialData()));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('notification helper', () => {
  test('produces a notification with kind, text, and a ~5s expiry window', () => {
    const before = Date.now();
    const n = notification('success', 'Sent $5');
    expect(n.kind).toBe('success');
    expect(n.text).toBe('Sent $5');
    expect(n.expiresAt - n.createdAt).toBe(5000);
    expect(n.createdAt).toBeGreaterThanOrEqual(before);
  });
});

describe('fetchFeed', () => {
  test('merges returned users and transactions and replaces feed order when beforeId is null', async () => {
    const store = newStore();
    const handlers = createAsyncHandlers(store);
    const u3 = makeUser({ id: 'u-3', firstName: 'Hank' });
    const tx = makeTx({ id: 't-9' });
    (actions.fetchFeedAction as any).mockResolvedValue({
      tab: 'public',
      ids: ['t-9'],
      users: [u3],
      transactions: [tx],
      reachedEnd: false,
    });

    await handlers.fetchFeed!('public', null, opts);

    const s = store.getState();
    expect(s.users['u-3']).toBe(u3);
    expect(s.transactions['t-9']).toBe(tx);
    expect(s.transactionOrder.public).toEqual(['t-9']);
  });

  test('appends to the existing tab order when beforeId is supplied', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['transactionOrder', 'public'], ['t-1', 't-2']]);
    const handlers = createAsyncHandlers(store);
    (actions.fetchFeedAction as any).mockResolvedValue({
      tab: 'public',
      ids: ['t-3', 't-4'],
      users: [],
      transactions: [],
      reachedEnd: true,
    });

    await handlers.fetchFeed!('public', 't-2', opts);

    expect(store.getState().transactionOrder.public).toEqual(['t-1', 't-2', 't-3', 't-4']);
  });
});

describe('searchTransactions', () => {
  test('writes results into search.results and hydrates referenced records', async () => {
    const store = newStore();
    const handlers = createAsyncHandlers(store);
    const tx = makeTx({ id: 't-7' });
    (actions.searchTransactionsAction as any).mockResolvedValue({
      ids: ['t-7'],
      users: [],
      transactions: [tx],
    });

    const ids = await handlers.searchTransactions!('coffee', opts);

    expect(ids).toEqual(['t-7']);
    expect(store.getState().search.results).toEqual(['t-7']);
    expect(store.getState().transactions['t-7']).toBe(tx);
  });

  test('throws when the abort signal fires after the action resolves', async () => {
    const store = newStore();
    const handlers = createAsyncHandlers(store);
    (actions.searchTransactionsAction as any).mockResolvedValue({
      ids: ['t-1'], users: [], transactions: [],
    });
    const ctrl = new AbortController();
    ctrl.abort();
    await expect(
      handlers.searchTransactions!('x', { signal: ctrl.signal }),
    ).rejects.toThrow('aborted');
  });
});

describe('likeTransaction — optimistic reconciliation', () => {
  test('on success, replaces the local tx with the authoritative server record', async () => {
    const store = newStore();
    const original = makeTx({ id: 't-1', likedByMe: true, likeCount: 5 });
    store.dispatch(['action/save', ['transactions', 't-1'], original]);
    const handlers = createAsyncHandlers(store);
    const fromServer = { ...original, likedByMe: false, likeCount: 4 };
    (actions.toggleLikeAction as any).mockResolvedValue(fromServer);

    await handlers.likeTransaction!('t-1', opts);

    expect(store.getState().transactions['t-1']).toEqual(fromServer);
  });

  test('on error, dispatches a revert using the snapshot it captured at handler entry', async () => {
    // The handler captures `before = getState().transactions[txId]` when it
    // first runs. In a real flow that's *after* the binding's optimistic
    // dispatch, so the revert restores whatever the store looked like when
    // the async kicked off — matching how the executor schedules handlers.
    const store = newStore();
    const seed = makeTx({ id: 't-1', likedByMe: false, likeCount: 4 });
    store.dispatch(['action/save', ['transactions', 't-1'], seed]);
    const handlers = createAsyncHandlers(store);
    (actions.toggleLikeAction as any).mockResolvedValue({ error: 'boom' });

    await expect(handlers.likeTransaction!('t-1', opts)).rejects.toThrow('boom');

    const after = store.getState().transactions['t-1'];
    expect(after.likedByMe).toBe(false);
    expect(after.likeCount).toBe(4);
  });
});

describe('addComment', () => {
  test('no-ops when the draft is whitespace', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['commentDraft'], '   ']);
    const handlers = createAsyncHandlers(store);
    await handlers.addComment!('t-1', opts);
    expect((actions.postCommentAction as any)).not.toHaveBeenCalled();
  });

  test('on success, replaces the tx and clears the draft', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['commentDraft'], 'great']);
    const handlers = createAsyncHandlers(store);
    const updated = makeTx({ id: 't-1', comments: [
      { id: 'c-1', authorId: 'u-1', text: 'great', createdAt: 0 },
    ]});
    (actions.postCommentAction as any).mockResolvedValue({
      transaction: updated,
      comment: updated.comments[0],
    });

    await handlers.addComment!('t-1', opts);

    expect(actions.postCommentAction).toHaveBeenCalledWith('t-1', 'great');
    expect(store.getState().transactions['t-1']).toEqual(updated);
    expect(store.getState().commentDraft).toBe('');
  });

  test('on server error, pushes an error notification and rethrows', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['commentDraft'], 'x']);
    const handlers = createAsyncHandlers(store);
    (actions.postCommentAction as any).mockResolvedValue({ error: 'forbidden' });

    await expect(handlers.addComment!('t-1', opts)).rejects.toThrow('forbidden');
    const ns = store.getState().notifications;
    expect(ns).toHaveLength(1);
    expect(ns[0].kind).toBe('error');
    expect(ns[0].text).toBe('forbidden');
  });
});

describe('createTransaction', () => {
  test('rejects when there is no current user', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['currentUserId'], null]);
    const handlers = createAsyncHandlers(store);
    await expect(handlers.createTransaction!(opts)).rejects.toThrow('not authenticated');
  });

  test('applies bonus when kind=pay and offer.expiresAt is in the future', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['draft', 'kind'], 'pay']);
    store.dispatch(['action/save', ['draft', 'amount'], '10']);
    store.dispatch(['action/save', ['draft', 'recipientId'], 'u-2']);
    store.dispatch(['action/save', ['draft', 'note'], 'rent']);
    store.dispatch(['action/save', ['offer', 'expiresAt'], Date.now() + 60_000]);
    const handlers = createAsyncHandlers(store);

    const tx = makeTx({ id: 't-99', amountCents: 1000, senderId: 'u-1', receiverId: 'u-2' });
    const sender = makeUser({ id: 'u-1', balanceCents: 24000 });
    const recipient = makeUser({ id: 'u-2', firstName: 'Skyler', balanceCents: 26000 });
    (actions.createTransactionAction as any).mockResolvedValue({
      transaction: tx, user: sender, recipient, bonusApplied: true,
    });

    await handlers.createTransaction!(opts);

    expect(actions.createTransactionAction).toHaveBeenCalledWith({
      kind: 'pay', amountCents: 1000, recipientId: 'u-2', note: 'rent', applyBonus: true,
    });
    const s = store.getState();
    expect(s.transactions['t-99']).toBe(tx);
    expect(s.users['u-1']).toBe(sender);
    expect(s.users['u-2']).toBe(recipient);
    expect(s.transactionOrder.personal[0]).toBe('t-99');
    expect(s.draft.completedId).toBe('t-99');
    expect(s.draft.bonusApplied).toBe(true);
    // Server cleared the bonus → local mirror cleared.
    expect(s.offer.expiresAt).toBeNull();
    // Success notification mentions the bonus.
    expect(s.notifications[0].text).toMatch(/\$1 bank bonus/);
  });

  test('does NOT apply bonus when kind=request', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['draft', 'kind'], 'request']);
    store.dispatch(['action/save', ['draft', 'amount'], '5']);
    store.dispatch(['action/save', ['draft', 'recipientId'], 'u-2']);
    store.dispatch(['action/save', ['offer', 'expiresAt'], Date.now() + 60_000]);
    const handlers = createAsyncHandlers(store);

    (actions.createTransactionAction as any).mockResolvedValue({
      transaction: makeTx(), user: makeUser(), recipient: makeUser({ id: 'u-2' }),
      bonusApplied: false,
    });
    await handlers.createTransaction!(opts);

    const args = (actions.createTransactionAction as any).mock.calls[0][0];
    expect(args.applyBonus).toBe(false);
  });

  test('on error, pushes notification and throws — no domain writes', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['draft', 'amount'], '5']);
    store.dispatch(['action/save', ['draft', 'recipientId'], 'u-2']);
    const handlers = createAsyncHandlers(store);
    (actions.createTransactionAction as any).mockResolvedValue({ error: 'declined' });

    await expect(handlers.createTransaction!(opts)).rejects.toThrow('declined');
    expect(store.getState().notifications[0]).toMatchObject({
      kind: 'error', text: 'declined',
    });
    expect(store.getState().draft.completedId).toBeNull();
  });
});

describe('banks', () => {
  test('fetchBanks merges every returned bank into the bankAccounts map', async () => {
    const store = newStore();
    const handlers = createAsyncHandlers(store);
    const a = makeBank({ id: 'b-1' });
    const b = makeBank({ id: 'b-2', bankName: 'Other' });
    (actions.fetchBanksAction as any).mockResolvedValue([a, b]);
    await handlers.fetchBanks!(opts);
    expect(store.getState().bankAccounts).toEqual({ 'b-1': a, 'b-2': b });
  });

  test('addBank on success persists the bank and resets the form', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['bankForm'], {
      bankName: 'Chase', account: '12345', routing: '67890',
    }]);
    const handlers = createAsyncHandlers(store);
    const created = makeBank({ id: 'b-99', bankName: 'Chase' });
    (actions.addBankAction as any).mockResolvedValue(created);

    await handlers.addBank!(opts);

    expect(actions.addBankAction).toHaveBeenCalledWith({
      bankName: 'Chase', account: '12345', routing: '67890',
    });
    expect(store.getState().bankAccounts['b-99']).toBe(created);
    expect(store.getState().bankForm).toEqual({ bankName: '', account: '', routing: '' });
  });

  test('addBank error notifies and throws', async () => {
    const store = newStore();
    const handlers = createAsyncHandlers(store);
    (actions.addBankAction as any).mockResolvedValue({ error: 'routing invalid' });
    await expect(handlers.addBank!(opts)).rejects.toThrow('routing invalid');
    expect(store.getState().notifications[0]).toMatchObject({
      kind: 'error', text: 'routing invalid',
    });
  });

  test('deleteBank removes the key entirely (not just nulled), throws on error', async () => {
    const store = newStore();
    store.dispatch(['action/save', ['bankAccounts', 'b-1'], makeBank()]);
    const handlers = createAsyncHandlers(store);

    (actions.removeBankAction as any).mockResolvedValueOnce({ ok: true });
    await handlers.deleteBank!('b-1', opts);
    // action/delete drops the key — distinct from save(undefined) which
    // would leave { 'b-1': undefined }.
    expect('b-1' in store.getState().bankAccounts).toBe(false);

    (actions.removeBankAction as any).mockResolvedValueOnce({ error: 'no perms' });
    await expect(handlers.deleteBank!('b-2', opts)).rejects.toThrow('no perms');
  });
});
