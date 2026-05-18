import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';

// Hoisted mocks for the Server Actions module — handlers.ts pulls these in.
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

import { HydrateStore, type Action } from '@input-actions/core';
import * as actions from '@/app/(authenticated)/actions';
import AppProviders from '@/components/AppProviders';
import BanksClient from '@/app/(authenticated)/banks/BanksClient';
import { makeBank, makeInitialData } from '@/lib/__tests__/fixtures';
import type { BankAccount } from '@/lib/types';

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

// Mirrors the production tree: server-component wraps the client in
// <HydrateStore> with batch save actions. We do the same here so the
// integration test exercises the real hydration path.
function renderBanks(initialBanks: BankAccount[] = [makeBank({ id: 'b-1' })]) {
  return render(
    <AppProviders initialData={makeInitialData()}>
      <HydrateStore
        actions={[
          [
            'action/batch',
            initialBanks.map(
              (b): Action => ['action/save', ['bankAccounts', b.id], b],
            ),
          ],
        ]}
      >
        <BanksClient />
      </HydrateStore>
    </AppProviders>,
  );
}

describe('BanksClient — integration through AppProviders', () => {
  test('seeds the store from the server-fetched initial banks', () => {
    renderBanks([
      makeBank({ id: 'b-1', bankName: 'Acme Federal' }),
      makeBank({ id: 'b-2', bankName: 'Second Bank' }),
    ]);
    expect(screen.getByText('Acme Federal')).toBeDefined();
    expect(screen.getByText('Second Bank')).toBeDefined();
  });

  test('adding a bank calls the Server Action with the form values and appends the result', async () => {
    renderBanks([]);
    expect(screen.getByText('No bank accounts. Add one below.')).toBeDefined();

    const created = makeBank({ id: 'b-new', bankName: 'New Bank' });
    (actions.addBankAction as any).mockResolvedValue(created);

    fireEvent.change(screen.getByLabelText('Bank name'), {
      target: { value: 'New Bank' },
    });
    fireEvent.change(screen.getByLabelText('Account number'), {
      target: { value: '12345' },
    });
    fireEvent.change(screen.getByLabelText('Routing number'), {
      target: { value: '67890' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Add account/i }));
    });

    await waitFor(() => {
      expect(actions.addBankAction).toHaveBeenCalledWith({
        bankName: 'New Bank',
        account: '12345',
        routing: '67890',
      });
    });
    expect(screen.getByText('New Bank')).toBeDefined();
    expect(screen.queryByText('No bank accounts. Add one below.')).toBeNull();
  });

  test('deleting a bank calls the Server Action and removes the row', async () => {
    renderBanks([makeBank({ id: 'b-1', bankName: 'Acme Federal' })]);
    (actions.removeBankAction as any).mockResolvedValue({ ok: true });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Remove/i }));
    });

    await waitFor(() => {
      expect(actions.removeBankAction).toHaveBeenCalledWith('b-1');
    });
    await waitFor(() => {
      expect(screen.queryByText('Acme Federal')).toBeNull();
    });
  });
});
