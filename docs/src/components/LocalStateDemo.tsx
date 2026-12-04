import { useLocalActions, type AsyncHandlerContext } from '@input-actions/core';
import './demo.css';

type SignupData = { name: string; email: string; newsletter: boolean };

// Stands in for a POST to your API. Waits a second, then rejects addresses
// at example.com so the error path can be tried too.
const handlers = {
  signUp: async ({ signal, getState }: AsyncHandlerContext<{ form: SignupData }>) => {
    const form = getState().form;
    await new Promise((resolve) => setTimeout(resolve, 1000));
    if (signal.aborted) return;
    if (form.email.endsWith('@example.com')) {
      throw new Error('That address is already registered.');
    }
    return { ok: true };
  },
};

const initialForm: SignupData = { name: '', email: '', newsletter: false };

/**
 * Signup form scoped to one component via useLocalActions. Watch the State
 * panel as you type and submit: the form fields, then `_async.signup` going
 * loading → success or error.
 */
export default function LocalStateDemo() {
  const { state, actions, isLoading, hasError, getError, getAsyncOp } = useLocalActions(
    { form: initialForm },
    handlers,
  );
  const sending = isLoading('signup');

  return (
    <form
      className="ia-demo"
      onSubmit={actions([
        ['action/event', 'event/preventDefault'],
        [
          'action/async',
          'signup',
          'signUp',
          { strategy: 'prevent', onSuccess: [['action/reset', ['form']]] },
        ],
      ])}
    >
      <div className="ia-demo__row">
        <span className="ia-demo__label">Name</span>
        <input
          type="text"
          required
          value={state.form.name}
          placeholder="Ada Lovelace"
          onChange={actions(['action/save', ['form', 'name'], 'event/target.value'])}
        />
      </div>
      <div className="ia-demo__row">
        <span className="ia-demo__label">Email</span>
        <input
          type="email"
          required
          value={state.form.email}
          placeholder="ada@example.org"
          onChange={actions(['action/save', ['form', 'email'], 'event/target.value'])}
        />
      </div>
      <div className="ia-demo__row">
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <input
            type="checkbox"
            checked={state.form.newsletter}
            onChange={actions(['action/toggle', ['form', 'newsletter']])}
          />
          Subscribe to newsletter
        </label>
        <button type="submit" className="ia-demo__button" disabled={sending}>
          {sending ? 'Sending…' : 'Sign up'}
        </button>
        <button
          type="button"
          className="ia-demo__button"
          onClick={actions(['action/reset', ['form']])}
        >
          Reset
        </button>
      </div>
      {hasError('signup') && <p role="alert">{getError('signup')}</p>}
      {getAsyncOp('signup')?.status === 'success' && <p>Thanks, you're signed up.</p>}
      <div className="ia-demo__panels">
        <div className="ia-demo__panel">
          <p className="ia-demo__panel-label">State</p>
          <pre className="ia-demo__state">{JSON.stringify(state, null, 2)}</pre>
        </div>
      </div>
    </form>
  );
}
