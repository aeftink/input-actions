'use client';

import { useState, useTransition } from 'react';
import { loginAction, signupAction } from './actions';

type Mode = 'login' | 'signup';

/**
 * Two-tab auth card. Form state is component-local; submit invokes the
 * Server Action with FormData. On success the action redirects, so this
 * component never sees a "success" branch — only the error path.
 *
 * `useTransition` is the React 19 / Next.js 16 idiom for "we're awaiting
 * a server response, render a pending state without blocking input." It
 * pairs naturally with Server Actions called from client.
 */
export default function AuthScreen() {
  const [mode, setMode] = useState<Mode>('login');
  return (
    <div className="auth">
      <div className="auth__card">
        <h1>RWA</h1>
        <div className="auth__tabs">
          <button
            type="button"
            className={`auth__tab${mode === 'login' ? ' active' : ''}`}
            onClick={() => setMode('login')}
          >
            Sign in
          </button>
          <button
            type="button"
            className={`auth__tab${mode === 'signup' ? ' active' : ''}`}
            onClick={() => setMode('signup')}
          >
            Create account
          </button>
        </div>
        {mode === 'login' ? <LoginForm /> : <SignupForm />}
      </div>
    </div>
  );
}

function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <p className="hint">
        Try any seeded username (<code>walter</code>, <code>skyler</code>,{' '}
        <code>hank</code>, <code>marie</code>, <code>jesse</code>) with any password.
      </p>
      <form
        action={(formData) => {
          setError(null);
          startTransition(async () => {
            const result = await loginAction(formData);
            if (result?.error) setError(result.error);
          });
        }}
      >
        <label className="field">
          <span className="field-label">Username</span>
          <input
            type="text"
            name="username"
            defaultValue="walter"
            autoFocus
            disabled={pending}
            required
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            type="password"
            name="password"
            defaultValue="demo"
            disabled={pending}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={pending} className="primary">
          {pending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </>
  );
}

function SignupForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <>
      <p className="hint">
        Create a new account — pick a username that isn't already seeded.
      </p>
      <form
        action={(formData) => {
          setError(null);
          startTransition(async () => {
            const result = await signupAction(formData);
            if (result?.error) setError(result.error);
          });
        }}
      >
        <div className="form-grid">
          <label className="field">
            <span className="field-label">First name</span>
            <input
              type="text"
              name="firstName"
              disabled={pending}
              autoFocus
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Last name</span>
            <input type="text" name="lastName" disabled={pending} required />
          </label>
        </div>
        <label className="field">
          <span className="field-label">Username</span>
          <input type="text" name="username" disabled={pending} required minLength={3} />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input type="password" name="password" disabled={pending} required minLength={4} />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={pending} className="primary">
          {pending ? 'Creating…' : 'Create account'}
        </button>
      </form>
    </>
  );
}
