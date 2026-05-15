import {
  useAsyncOperation,
  useBoundActions,
  useStateMachine,
  useStore,
} from '@input-actions/core';
import type { AppState } from '../types';

/**
 * Login surface. The auth state machine drives "what should happen on
 * submit" — clicking the button transitions to `signing-in`, whose
 * onEnter fires the login async. The async's onSuccess / onError fields
 * transition the FSM to authenticated or back to unauthenticated.
 *
 * Notice there's no useEffect chain reading the async op — the FSM and
 * the action graph close the cycle together.
 */
export default function AuthScreen() {
  const { currentMode } = useStateMachine('auth');
  const loginForm = useStore<AppState, AppState['loginForm']>((s) => s.loginForm);
  const error = useStore<AppState, string | undefined>((s) => s.auth.error);
  const op = useAsyncOperation('auth', { clearOnUnmount: false });

  const controls = useBoundActions('auth.controls');
  const userH = useBoundActions('auth.login.username');
  const passH = useBoundActions('auth.login.password');

  const submitting = currentMode === 'signing-in' || op.isLoading;

  return (
    <div className="auth">
      <div className="auth__card">
        <h1>RWA</h1>
        <p className="hint">
          Try any seeded username (<code>walter</code>, <code>skyler</code>,{' '}
          <code>hank</code>, <code>marie</code>, <code>jesse</code>) with any
          password.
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
      </div>
    </div>
  );
}
