import {
  useAsyncOperation,
  useBoundActions,
  useStateMachine,
  useStore,
} from '@input-actions/core';
import type { AppState, AuthScreenMode } from '../types';

/**
 * Login + signup. The auth state machine has parallel branches
 * (`signing-in`, `signing-up`) reachable from `unauthenticated`. The
 * form variant (driven by `state.authScreen`) dispatches into the right
 * branch on submit; the async's onSuccess/onError fields close the
 * cycle the same way regardless of which branch we took.
 */
export default function AuthScreen() {
  const screen = useStore<AppState, AuthScreenMode>((s) => s.authScreen);
  return (
    <div className="auth">
      <div className="auth__card">
        <h1>RWA</h1>
        <AuthScreenTabs active={screen} />
        {screen === 'login' ? <LoginForm /> : <SignupForm />}
      </div>
    </div>
  );
}

function AuthScreenTabs({ active }: { active: AuthScreenMode }) {
  const screenH = useBoundActions('auth.screen');
  return (
    <div className="auth__tabs">
      <button
        type="button"
        className={`auth__tab${active === 'login' ? ' active' : ''}`}
        onClick={() => screenH.onShowLogin?.()}
      >
        Sign in
      </button>
      <button
        type="button"
        className={`auth__tab${active === 'signup' ? ' active' : ''}`}
        onClick={() => screenH.onShowSignup?.()}
      >
        Create account
      </button>
    </div>
  );
}

function LoginForm() {
  const { currentMode } = useStateMachine('auth');
  const loginForm = useStore<AppState, AppState['loginForm']>((s) => s.loginForm);
  const error = useStore<AppState, string | undefined>((s) => s.auth.error);
  const op = useAsyncOperation('auth', { clearOnUnmount: false });

  const controls = useBoundActions('auth.controls');
  const userH = useBoundActions('auth.login.username');
  const passH = useBoundActions('auth.login.password');

  const submitting = currentMode === 'signing-in' || op.isLoading;

  return (
    <>
      <p className="hint">
        Try any seeded username (<code>walter</code>, <code>skyler</code>,{' '}
        <code>hank</code>, <code>marie</code>, <code>jesse</code>) with any password.
      </p>
      <form onSubmit={controls.onSubmit}>
        <label className="field">
          <span className="field-label">Username</span>
          <input
            type="text"
            value={loginForm.username}
            onChange={userH.onChange}
            autoFocus
            disabled={submitting}
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            value={loginForm.password}
            onChange={passH.onChange}
            disabled={submitting}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={submitting} className="primary">
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </>
  );
}

function SignupForm() {
  const { currentMode } = useStateMachine('auth');
  const signupForm = useStore<AppState, AppState['signupForm']>(
    (s) => s.signupForm,
  );
  const error = useStore<AppState, string | undefined>((s) => s.auth.error);
  const op = useAsyncOperation('auth', { clearOnUnmount: false });

  const controls = useBoundActions('auth.signup.controls');
  const userH = useBoundActions('auth.signup.username');
  const passH = useBoundActions('auth.signup.password');
  const firstH = useBoundActions('auth.signup.firstName');
  const lastH = useBoundActions('auth.signup.lastName');

  const submitting = currentMode === 'signing-up' || op.isLoading;
  const valid =
    signupForm.username.trim().length >= 3 &&
    signupForm.password.length >= 4 &&
    signupForm.firstName.trim().length > 0 &&
    signupForm.lastName.trim().length > 0;

  return (
    <>
      <p className="hint">
        Create a new account — existing seeded usernames are taken, pick anything else.
      </p>
      <form onSubmit={controls.onSubmit}>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">First name</span>
            <input
              type="text"
              value={signupForm.firstName}
              onChange={firstH.onChange}
              disabled={submitting}
              autoFocus
            />
          </label>
          <label className="field">
            <span className="field-label">Last name</span>
            <input
              type="text"
              value={signupForm.lastName}
              onChange={lastH.onChange}
              disabled={submitting}
            />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Username</span>
          <input
            type="text"
            value={signupForm.username}
            onChange={userH.onChange}
            disabled={submitting}
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            value={signupForm.password}
            onChange={passH.onChange}
            disabled={submitting}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={submitting || !valid} className="primary">
          {submitting ? 'Creating…' : 'Create account'}
        </button>
      </form>
    </>
  );
}
