import { useLocalActions } from '@input-actions/core';
import './demo.css';

/**
 * Tiny form scoped to one component via useLocalActions. Watch the State
 * panel update as you type — same component owns the state and the form;
 * no provider, no adapter, no setup beyond the one hook call.
 */
export default function LocalStateDemo() {
  const { state, actions } = useLocalActions({
    name: '',
    email: '',
    newsletter: false,
  });

  return (
    <div className="ia-demo">
      <div className="ia-demo__row">
        <span className="ia-demo__label">Name</span>
        <input
          type="text"
          value={state.name}
          placeholder="Ada Lovelace"
          onChange={actions(['action/save', ['name'], 'event/target.value'])}
        />
      </div>
      <div className="ia-demo__row">
        <span className="ia-demo__label">Email</span>
        <input
          type="email"
          value={state.email}
          placeholder="ada@example.com"
          onChange={actions(['action/save', ['email'], 'event/target.value'])}
        />
      </div>
      <div className="ia-demo__row">
        <label
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <input
            type="checkbox"
            checked={state.newsletter}
            onChange={actions(['action/toggle', ['newsletter']])}
          />
          Subscribe to newsletter
        </label>
        <button
          type="button"
          className="ia-demo__button"
          onClick={actions(['action/reset'])}
        >
          Reset
        </button>
      </div>
      <div className="ia-demo__panels">
        <div className="ia-demo__panel">
          <p className="ia-demo__panel-label">State</p>
          <pre className="ia-demo__state">{JSON.stringify(state, null, 2)}</pre>
        </div>
      </div>
    </div>
  );
}
