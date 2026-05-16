import { useBoundActions, useStore } from '@input-actions/core';
import {
  formatMoney,
  prepareContacts,
  prepareNewTxGate,
  shallowEqualUsers,
} from '../prepare';
import type { AppState, NewTxMode, User } from '../types';

/**
 * Multi-step new-transaction wizard driven by the `draft` state machine.
 * Each mode renders a focused step component; the FSM dictates which.
 * `wizard.nav` is the machine-rooted bindings entry — different handlers
 * per mode, rendered by the shared footer.
 */
export default function NewTransaction() {
  const mode = useStore<AppState, NewTxMode>((s) => s.draft.mode);
  const Step = STEP[mode] ?? AmountStep;
  return (
    <div className="screen new-tx">
      <h2>New transaction</h2>
      <KindToggle />
      <Step />
      <WizardNav />
    </div>
  );
}

const STEP: Record<NewTxMode, () => JSX.Element> = {
  idle: AmountStep, // shouldn't normally render
  amount: AmountStep,
  recipient: RecipientStep,
  review: ReviewStep,
  submitting: SubmittingStep,
  done: DoneStep,
  failed: FailedStep,
};

function KindToggle() {
  const kind = useStore<AppState, 'pay' | 'request'>((s) => s.draft.kind);
  const mode = useStore<AppState, NewTxMode>((s) => s.draft.mode);
  const payH = useBoundActions('newtx.kind', { kind: 'pay' });
  const reqH = useBoundActions('newtx.kind', { kind: 'request' });

  // Kind is locked once past `amount` so user-flow can't quietly switch.
  const disabled = mode !== 'amount' && mode !== 'idle';

  return (
    <div className="kind-toggle">
      <button
        className={`kind-btn ${kind === 'pay' ? 'active' : ''}`}
        onClick={() => payH.onSelect?.()}
        disabled={disabled}
      >
        Pay
      </button>
      <button
        className={`kind-btn ${kind === 'request' ? 'active' : ''}`}
        onClick={() => reqH.onSelect?.()}
        disabled={disabled}
      >
        Request
      </button>
    </div>
  );
}

function AmountStep() {
  const amount = useStore<AppState, string>((s) => s.draft.amount);
  const note = useStore<AppState, string>((s) => s.draft.note);
  const amountH = useBoundActions('newtx.amount');
  const noteH = useBoundActions('newtx.note');

  return (
    <section className="step">
      <label className="field">
        <span className="field-label">Amount (USD)</span>
        <input
          type="text"
          inputMode="decimal"
          value={amount}
          placeholder="0.00"
          onChange={amountH.onChange}
          autoFocus
        />
      </label>
      <label className="field">
        <span className="field-label">Note</span>
        <input
          type="text"
          value={note}
          placeholder="What's it for?"
          onChange={noteH.onChange}
        />
      </label>
    </section>
  );
}

function RecipientStep() {
  const contacts = useStore<AppState, User[]>(
    (s) => prepareContacts(s),
    shallowEqualUsers,
  );
  const selectedId = useStore<AppState, string>((s) => s.draft.recipientId);

  return (
    <section className="step">
      <ul className="contact-list">
        {contacts.map((u) => (
          <RecipientRow key={u.id} user={u} selected={u.id === selectedId} />
        ))}
      </ul>
    </section>
  );
}

function RecipientRow({ user, selected }: { user: User; selected: boolean }) {
  const h = useBoundActions('newtx.recipient', { id: user.id });
  return (
    <li>
      <button
        className={selected ? 'contact-row selected' : 'contact-row'}
        onClick={() => h.onSelect?.()}
      >
        <span className="avatar" style={{ background: user.avatarColor }}>
          {user.firstName.charAt(0)}
        </span>
        <span>
          <strong>
            {user.firstName} {user.lastName}
          </strong>
          <small>@{user.username}</small>
        </span>
      </button>
    </li>
  );
}

function ReviewStep() {
  const draft = useStore<AppState, AppState['draft']>((s) => s.draft);
  const recipient = useStore<AppState, User | undefined>(
    (s) => s.users[s.draft.recipientId],
  );
  // Offer eligibility for the messaging only — the actual claim is decided
  // at submit time in the handler. Reading the stable timestamp here, not
  // the per-second tick.
  const offerExpiresAt = useStore<AppState, number | null>(
    (s) => s.offer.expiresAt,
  );
  const offerActive =
    draft.kind === 'pay' &&
    offerExpiresAt !== null &&
    offerExpiresAt > Date.now();
  const verb = draft.kind === 'pay' ? 'Pay' : 'Request';

  return (
    <section className="step review">
      <div className="review__row">
        <span className="hint-small">Action</span>
        <strong>{verb}</strong>
      </div>
      <div className="review__row">
        <span className="hint-small">Amount</span>
        <strong>{formatMoney(Math.round(Number(draft.amount) * 100))}</strong>
      </div>
      <div className="review__row">
        <span className="hint-small">
          {draft.kind === 'pay' ? 'To' : 'From'}
        </span>
        <strong>
          {recipient
            ? `${recipient.firstName} ${recipient.lastName}`
            : '—'}
        </strong>
      </div>
      {draft.note && (
        <div className="review__row">
          <span className="hint-small">Note</span>
          <span>{draft.note}</span>
        </div>
      )}
      {offerActive && (
        <div className="review__bonus">
          💸 <strong>Send Bonus</strong> applies — the bank adds <strong>$1</strong> to the recipient.
        </div>
      )}
    </section>
  );
}

function SubmittingStep() {
  return (
    <section className="step submitting">
      <div className="spinner" aria-hidden />
      <p className="hint">Processing transaction…</p>
    </section>
  );
}

function DoneStep() {
  const txId = useStore<AppState, string | null>(
    (s) => s.draft.completedId,
  );
  const bonusApplied = useStore<AppState, boolean>(
    (s) => s.draft.bonusApplied === true,
  );
  const wiz = useBoundActions('newtx.wizard');
  return (
    <section className="step done">
      <div className="confirmed__check">✓</div>
      <h3>Transaction sent</h3>
      {bonusApplied && (
        <p className="bonus-applied">
          💸 Send Bonus applied — recipient received an extra <strong>$1</strong> from the bank.
        </p>
      )}
      <p className="hint-small">Returning to feed…</p>
      {txId && wiz.onView && (
        <button className="ghost" onClick={() => wiz.onView?.()}>
          View transaction
        </button>
      )}
    </section>
  );
}

function FailedStep() {
  const error = useStore<AppState, string | undefined>(
    (s) => (s as any)._async?.['create-tx']?.error,
  );
  return (
    <section className="step failed">
      <div className="failed__x">×</div>
      <h3>Transaction failed</h3>
      <p className="hint">{error ?? 'Unknown error.'}</p>
    </section>
  );
}

function WizardNav() {
  const handlers = useBoundActions('newtx.wizard');
  const gate = useStore<AppState, ReturnType<typeof prepareNewTxGate>>(
    (s) => prepareNewTxGate(s),
    (a, b) =>
      a.canAdvance === b.canAdvance && a.blocker === b.blocker,
  );

  return (
    <footer className="wizard-nav">
      <div className="wizard-nav__left">
        {handlers.onBack && (
          <button className="ghost" onClick={() => handlers.onBack?.()}>
            ← Back
          </button>
        )}
        {handlers.onCancel && (
          <button className="ghost" onClick={() => handlers.onCancel?.()}>
            Cancel
          </button>
        )}
      </div>
      <div className="wizard-nav__right">
        {!gate.canAdvance && gate.blocker && (
          <span className="hint hint-small">{gate.blocker}</span>
        )}
        {handlers.onNext && (
          <button
            onClick={() => handlers.onNext?.()}
            disabled={!gate.canAdvance}
          >
            Next →
          </button>
        )}
        {handlers.onConfirm && (
          <button
            className="primary"
            onClick={() => handlers.onConfirm?.()}
          >
            Send
          </button>
        )}
        {handlers.onRetry && (
          <button onClick={() => handlers.onRetry?.()}>Try again</button>
        )}
      </div>
    </footer>
  );
}
