import {
  useAsyncOperation,
  useBoundActions,
  useStore,
} from '@input-actions/core';
import type { AppState, BankAccount } from '../types';

/**
 * Bank accounts: list + add + delete. Uses three async ops (`banks`,
 * `bank-add`, `bank-del-<id>`) each with the prevent strategy so a user
 * can't double-submit.
 */
export default function BanksScreen() {
  const userId = useStore<AppState, string | null>((s) => s.currentUserId);
  const myBanks = useStore<AppState, BankAccount[]>(
    (s) =>
      Object.values(s.bankAccounts).filter((b) => b.userId === s.currentUserId),
    (a, b) =>
      a.length === b.length && a.every((x, i) => x.id === b[i]?.id),
  );
  const fetchOp = useAsyncOperation('banks', { clearOnUnmount: false });

  if (!userId) return null;

  return (
    <div className="screen">
      <header className="screen-header">
        <h2>Bank accounts</h2>
      </header>
      {fetchOp.isLoading && myBanks.length === 0 ? (
        <p className="hint">Loading…</p>
      ) : (
        <ul className="bank-list">
          {myBanks.length === 0 && (
            <li className="hint">No bank accounts. Add one below.</li>
          )}
          {myBanks.map((b) => (
            <BankRow key={b.id} bank={b} />
          ))}
        </ul>
      )}
      <AddBankForm />
    </div>
  );
}

function BankRow({ bank }: { bank: BankAccount }) {
  const h = useBoundActions('bank.delete', { id: bank.id });
  const op = useAsyncOperation(`bank-del-${bank.id}`, { clearOnUnmount: false });
  return (
    <li className="bank-row">
      <div>
        <strong>{bank.bankName}</strong>
        <span className="hint-small">
          Acct ••{bank.accountLast4} · Rtg ••{bank.routingLast4}
        </span>
      </div>
      <button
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
          <input
            type="text"
            value={form.bankName}
            onChange={nameH.onChange}
          />
        </label>
        <label className="field">
          <span className="field-label">Account number</span>
          <input
            type="text"
            value={form.account}
            onChange={acctH.onChange}
          />
        </label>
        <label className="field">
          <span className="field-label">Routing number</span>
          <input
            type="text"
            value={form.routing}
            onChange={rtgH.onChange}
          />
        </label>
      </div>
      <button type="submit" disabled={submitDisabled}>
        {op.isLoading ? 'Adding…' : 'Add account'}
      </button>
      {op.hasError && <p className="error">{op.error}</p>}
    </form>
  );
}
