'use client';

import {
  useAsyncOperation,
  useBoundActions,
  useStore,
} from '@input-actions/core';
import type { AppState, BankAccount } from '@/lib/types';

/**
 * Banks list + add + delete. The server's bank records have been seeded
 * into the store by the page's <HydrateStore> wrapper — this component
 * just reads them and dispatches through input-actions handlers.
 */
export default function BanksClient() {
  const myBanks = useStore<AppState, BankAccount[]>(
    (s) =>
      Object.values(s.bankAccounts).filter((b) => b.userId === s.currentUserId),
    (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i]?.id),
  );

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>Bank accounts</h2>
      </header>
      <ul className="bank-list">
        {myBanks.length === 0 && (
          <li className="hint">No bank accounts. Add one below.</li>
        )}
        {myBanks.map((b) => (
          <BankRow key={b.id} bank={b} />
        ))}
      </ul>
      <AddBankForm />
    </div>
  );
}

function BankRow({ bank }: { bank: BankAccount }) {
  const h = useBoundActions('bank.delete', { id: bank.id });
  const op = useAsyncOperation(`bank-del-${bank.id}`, {
    clearOnUnmount: false,
  });
  return (
    <li className="bank-row">
      <div>
        <strong>{bank.bankName}</strong>
        <span className="hint-small">
          Acct ••{bank.accountLast4} · Rtg ••{bank.routingLast4}
        </span>
      </div>
      <button
        type="button"
        className="ghost"
        onClick={() => h.onClick?.()}
        disabled={op.isLoading}
      >
        {op.isLoading ? 'Removing…' : 'Remove'}
      </button>
    </li>
  );
}

function AddBankForm() {
  const form = useStore<AppState, AppState['bankForm']>((s) => s.bankForm);
  const nameH = useBoundActions('bank.form.name');
  const acctH = useBoundActions('bank.form.account');
  const rtgH = useBoundActions('bank.form.routing');
  const submitH = useBoundActions('bank.add');
  const op = useAsyncOperation('bank-add', { clearOnUnmount: false });

  const submitDisabled =
    !form.bankName.trim() ||
    form.account.length < 4 ||
    form.routing.length < 4 ||
    op.isLoading;

  return (
    <form className="bank-form" onSubmit={submitH.onClick}>
      <h3>Add bank account</h3>
      <div className="form-grid">
        <label className="field span-2">
          <span className="field-label">Bank name</span>
          <input type="text" value={form.bankName} onChange={nameH.onChange} />
        </label>
        <label className="field">
          <span className="field-label">Account number</span>
          <input type="text" value={form.account} onChange={acctH.onChange} />
        </label>
        <label className="field">
          <span className="field-label">Routing number</span>
          <input type="text" value={form.routing} onChange={rtgH.onChange} />
        </label>
      </div>
      <button type="submit" disabled={submitDisabled}>
        {op.isLoading ? 'Adding…' : 'Add account'}
      </button>
      {op.hasError && <p className="error">{op.error}</p>}
    </form>
  );
}
