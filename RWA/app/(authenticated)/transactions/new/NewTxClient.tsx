'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type JSX } from 'react';
import {
  useBoundActions,
  useDispatch,
  useStateMachine,
  useStore,
} from '@input-actions/core';
import {
  formatMoney,
  prepareNewTxGate,
} from '@/lib/prepare';
import type { AppState, NewTxMode, User } from '@/lib/types';

/**
 * Multi-step new-transaction wizard. The FSM (`newTxMachine`) drives
 * which step renders. The actual transaction creation lives in a Server
 * Action — the `submitting` state's onEnter dispatches `createTransaction`
 * which the handler wraps with `createTransactionAction`. On success the
 * machine transitions to `done` and the page auto-navigates back to /feed
 * 1.5s later via machine/delay.
 *
 * Contacts come from the server as a prop (no client fetch).
 */
export default function NewTxClient({ contacts }: { contacts: User[] }) {
  const dispatch = useDispatch();
  const router = useRouter();
  const mode = useStore<AppState, NewTxMode>((s) => s.draft.mode);
  const completedId = useStore<AppState, string | null>(
    (s) => s.draft.completedId,
  );

  // Open the wizard when this route mounts.
  useEffect(() => {
    dispatch(['machine/transition', 'draft', 'amount']);
    return () => {
      // Reset on leave.
      dispatch(['machine/force', 'draft', 'idle']);
      dispatch([
        'action/batch',
        [
          ['action/save', ['draft', 'recipientId'], ''],
          ['action/save', ['draft', 'amount'], ''],
          ['action/save', ['draft', 'note'], ''],
          ['action/save', ['draft', 'completedId'], null],
        ],
      ]);
    };
  }, [dispatch]);

  // After the FSM auto-transitions back to `idle` (the delay fires at
  // ~1.5s after `done`), navigate to the feed.
  useEffect(() => {
    if (mode === 'idle' && completedId !== null) {
      router.push('/feed');
    }
  }, [mode, completedId, router]);

  return (
    <div className="screen new-tx">
      <h2>New transaction</h2>
      <KindToggle />
      <Step mode={mode} contacts={contacts} />
      <WizardNav onCancelHref="/feed" router={router} />
    </div>
  );
}

const STEPS: Record<
  NewTxMode,
  (props: { contacts: User[] }) => JSX.Element
> = {
  idle: () => <></>,
  amount: AmountStep,
  recipient: RecipientStep,
  review: ReviewStep,
  submitting: SubmittingStep,
  done: DoneStep,
  failed: FailedStep,
};

function Step({ mode, contacts }: { mode: NewTxMode; contacts: User[] }) {
  const S = STEPS[mode];
  return <S contacts={contacts} />;
}

function KindToggle() {
  const kind = useStore<AppState, 'pay' | 'request'>((s) => s.draft.kind);
  const mode = useStore<AppState, NewTxMode>((s) => s.draft.mode);
  const payH = useBoundActions('newtx.kind', { kind: 'pay' });
  const reqH = useBoundActions('newtx.kind', { kind: 'request' });
  const disabled = mode !== 'amount' && mode !== 'idle';

  return (
    <div className="kind-toggle">
      <button
        type="button"
        className={`kind-btn ${kind === 'pay' ? 'active' : ''}`}
        onClick={() => payH.onSelect?.()}
        disabled={disabled}
      >
        Pay
      </button>
      <button
        type="button"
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

function RecipientStep({ contacts }: { contacts: User[] }) {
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

function RecipientRow({
  user,
  selected,
}: {
  user: User;
  selected: boolean;
}) {
  const h = useBoundActions('newtx.recipient', { id: user.id });
  return (
    <li>
      <button
        type="button"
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

function ReviewStep({ contacts }: { contacts: User[] }) {
  const draft = useStore<AppState, AppState['draft']>((s) => s.draft);
  // The recipient comes from the server's contact list: `state.users` only
  // holds people who appear in the feed, which for a new account is nobody.
  const recipient = contacts.find((u) => u.id === draft.recipientId);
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
          {recipient ? `${recipient.firstName} ${recipient.lastName}` : '—'}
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
          💸 <strong>Send Bonus</strong> applies — the bank adds{' '}
          <strong>$1</strong> to the recipient.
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
  const bonusApplied = useStore<AppState, boolean>(
    (s) => s.draft.bonusApplied === true,
  );
  return (
    <section className="step done">
      <div className="confirmed__check">✓</div>
      <h3>Transaction sent</h3>
      {bonusApplied && (
        <p className="bonus-applied">
          💸 Send Bonus applied — recipient received an extra{' '}
          <strong>$1</strong> from the bank.
        </p>
      )}
      <p className="hint-small">Returning to feed…</p>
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

function WizardNav({
  onCancelHref,
  router,
}: {
  onCancelHref: string;
  router: ReturnType<typeof useRouter>;
}) {
  const handlers = useBoundActions('newtx.wizard');
  const gate = useStore<AppState, ReturnType<typeof prepareNewTxGate>>(
    (s) => prepareNewTxGate(s),
    (a, b) => a.canAdvance === b.canAdvance && a.blocker === b.blocker,
  );
  const mode = useStateMachine('draft').currentMode;
  const showCancel = mode === 'amount';

  return (
    <footer className="wizard-nav">
      <div className="wizard-nav__left">
        {handlers.onBack && (
          <button
            type="button"
            className="ghost"
            onClick={() => handlers.onBack?.()}
          >
            ← Back
          </button>
        )}
        {showCancel && (
          <button
            type="button"
            className="ghost"
            onClick={() => router.push(onCancelHref)}
          >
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
            type="button"
            onClick={() => handlers.onNext?.()}
            disabled={!gate.canAdvance}
          >
            Next →
          </button>
        )}
        {handlers.onConfirm && (
          <button
            type="button"
            className="primary"
            onClick={() => handlers.onConfirm?.()}
          >
            Send
          </button>
        )}
        {handlers.onRetry && (
          <button type="button" onClick={() => handlers.onRetry?.()}>
            Try again
          </button>
        )}
      </div>
    </footer>
  );
}
