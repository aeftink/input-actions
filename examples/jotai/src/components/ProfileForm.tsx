import { useAsyncOperation, useDispatch, useStore } from '@input-actions/core';
import type { AppState } from '../store';

/**
 * Profile form driven by input-actions. The fields, the dispatches, and the
 * async save flow all use the standard library API — same as any other
 * input-actions example, regardless of which adapter is underneath.
 */
export default function ProfileForm() {
  const dispatch = useDispatch();
  // Selector subscription — narrows re-renders to just the profile slice.
  const profile = useStore<AppState, AppState['profile']>((s) => s.profile);
  const save = useAsyncOperation('save-profile', { clearOnUnmount: false });

  const onSave = () => {
    dispatch([
      'action/async',
      'save-profile',
      'saveProfile',
      { strategy: 'prevent' },
      profile,
    ]);
  };

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>Profile</h2>
        <span className={`badge ${save.status ?? 'idle'}`}>
          {save.status ?? 'idle'}
        </span>
      </header>

      <label>
        Name
        <input
          type="text"
          value={profile.name}
          onChange={(e) =>
            dispatch(['action/save', ['profile', 'name'], e.target.value])
          }
          placeholder="Your name"
        />
      </label>

      <label>
        Email
        <input
          type="email"
          value={profile.email}
          onChange={(e) =>
            dispatch(['action/save', ['profile', 'email'], e.target.value])
          }
          placeholder="you@example.com"
        />
      </label>

      <label>
        Avatar URL
        <input
          type="text"
          value={profile.avatar}
          onChange={(e) =>
            dispatch(['action/save', ['profile', 'avatar'], e.target.value])
          }
          placeholder="https://..."
        />
      </label>

      <div className="actions">
        <button
          type="button"
          className="secondary"
          onClick={() => dispatch(['action/reset', ['profile']])}
        >
          Reset
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={save.isLoading || !profile.email}
        >
          {save.isLoading ? 'Saving…' : 'Save profile'}
        </button>
      </div>

      {save.hasError && (
        <div className="error">Save failed: {save.error}</div>
      )}
      {save.status === 'success' && (
        <div className="ok">Saved successfully.</div>
      )}
    </section>
  );
}
