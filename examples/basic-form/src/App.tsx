import { useLocalActions } from '@input-actions/core';
import './App.css';

// Mock async handlers for demonstration
const asyncHandlers = {
  validateEmail: async (email: string): Promise<{ valid: boolean; suggestion?: string }> => {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    if (!email.includes('@')) {
      throw new Error('Invalid email format');
    }

    if (email.includes('test')) {
      return {
        valid: true,
        suggestion: 'Consider using a more professional email'
      };
    }

    return { valid: true };
  },

  submitForm: async (formData: any): Promise<{ success: boolean; id: string }> => {
    // Simulate form submission
    await new Promise(resolve => setTimeout(resolve, 2000));

    if (formData.username === 'error') {
      throw new Error('Username "error" is not allowed');
    }

    return {
      success: true,
      id: Math.random().toString(36).substr(2, 9)
    };
  },

  autoSave: async (data: any): Promise<{ saved: boolean; timestamp: number }> => {
    // Simulate auto-save
    await new Promise(resolve => setTimeout(resolve, 500));

    // Store in localStorage for demo
    localStorage.setItem('form-draft', JSON.stringify(data));

    return {
      saved: true,
      timestamp: Date.now()
    };
  }
};

function App() {
  const {
    state,
    executeActions,
    isLoading,
    hasError,
    getError,
    getData
  } = useLocalActions({
    // Form fields
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    newsletter: false,
    country: '',
    bio: '',

    // UI state
    step: 1,
    submitted: false,

    // Counters and arrays for demo
    clickCount: 0,
    tags: [] as string[],
    currentTag: ''
  }, asyncHandlers);

  const isFormValid = state.username.length > 0 &&
                     state.email.length > 0 &&
                     state.password.length >= 6 &&
                     state.password === state.confirmPassword;

  return (
    <div className="App">
      <header className="App-header">
        <h1>Input Actions - Basic Form Example</h1>
        <p>Demonstrating local state management with declarative actions</p>
      </header>

      <main className="main-content">

        {/* Basic Form Section */}
        <section className="form-section">
          <h2>User Registration Form</h2>

          <div className="form-row">
            <label>
              Username *
              <input
                type="text"
                value={state.username}
                placeholder="Enter username"
                onInput={(e) => executeActions([
                  ['action/save', ['username'], 'event/target.value'],
                  ['action/async-debounce', 'auto-save', 'autoSave', 1000, state]
                ], e)}
              />
            </label>
          </div>

          <div className="form-row">
            <label>
              Email *
              <input
                type="email"
                value={state.email}
                placeholder="Enter email"
                onInput={(e) => executeActions([
                  ['action/save', ['email'], 'event/target.value']
                ], e)}
                onBlur={(e) => executeActions([
                  ['action/async-prevent', 'validate-email', 'validateEmail', 'event/target.value']
                ], e)}
              />
              {isLoading('validate-email') && (
                <span className="loading">Validating email...</span>
              )}
              {hasError('validate-email') && (
                <span className="error">{getError('validate-email')}</span>
              )}
              {getData('validate-email')?.suggestion && (
                <span className="suggestion">{getData('validate-email').suggestion}</span>
              )}
            </label>
          </div>

          <div className="form-row">
            <label>
              Password *
              <input
                type="password"
                value={state.password}
                placeholder="Enter password (min 6 characters)"
                onInput={(e) => executeActions([
                  ['action/save', ['password'], 'event/target.value']
                ], e)}
              />
              {state.password && state.password.length < 6 && (
                <span className="error">Password must be at least 6 characters</span>
              )}
            </label>
          </div>

          <div className="form-row">
            <label>
              Confirm Password *
              <input
                type="password"
                value={state.confirmPassword}
                placeholder="Confirm your password"
                onInput={(e) => executeActions([
                  ['action/save', ['confirmPassword'], 'event/target.value']
                ], e)}
              />
              {state.confirmPassword && state.password !== state.confirmPassword && (
                <span className="error">Passwords do not match</span>
              )}
            </label>
          </div>

          <div className="form-row">
            <label>
              Country
              <select
                value={state.country}
                onChange={(e) => executeActions([
                  ['action/save', ['country'], 'event/target.value']
                ], e)}
              >
                <option value="">Select a country</option>
                <option value="us">United States</option>
                <option value="uk">United Kingdom</option>
                <option value="ca">Canada</option>
                <option value="au">Australia</option>
              </select>
            </label>
          </div>

          <div className="form-row">
            <label>
              Bio
              <textarea
                value={state.bio}
                placeholder="Tell us about yourself..."
                rows={3}
                onInput={(e) => executeActions([
                  ['action/save', ['bio'], 'event/target.value']
                ], e)}
              />
              <small>{state.bio.length} characters</small>
            </label>
          </div>

          <div className="form-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={state.newsletter}
                onChange={(e) => executeActions([
                  ['action/toggle', ['newsletter']]
                ], e)}
              />
              Subscribe to newsletter
            </label>
          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={() => executeActions([
                ['action/reset']
              ])}
              className="button secondary"
            >
              Reset Form
            </button>

            <button
              type="submit"
              disabled={!isFormValid || isLoading('submit')}
              onClick={(e) => executeActions([
                ['action/event', 'event/preventDefault'],
                ['action/async-prevent', 'submit', 'submitForm', {
                  username: state.username,
                  email: state.email,
                  password: state.password,
                  country: state.country,
                  bio: state.bio,
                  newsletter: state.newsletter
                }]
              ], e)}
              className="button primary"
            >
              {isLoading('submit') ? 'Submitting...' : 'Submit'}
            </button>
          </div>

          {hasError('submit') && (
            <div className="error-box">
              Error: {getError('submit')}
            </div>
          )}

          {getData('submit')?.success && (
            <div className="success-box">
              Form submitted successfully! ID: {getData('submit').id}
            </div>
          )}
        </section>

        {/* Interactive Demos Section */}
        <section className="demo-section">
          <h2>Interactive Action Demos</h2>

          {/* Counter Demo */}
          <div className="demo-card">
            <h3>Counter Demo</h3>
            <p>Click count: {state.clickCount}</p>
            <div className="button-group">
              <button
                onClick={() => executeActions([
                  ['action/increment', ['clickCount'], 1]
                ])}
                className="button small"
              >
                +1
              </button>
              <button
                onClick={() => executeActions([
                  ['action/increment', ['clickCount'], 5]
                ])}
                className="button small"
              >
                +5
              </button>
              <button
                onClick={() => executeActions([
                  ['action/decrement', ['clickCount'], 1]
                ])}
                className="button small"
              >
                -1
              </button>
              <button
                onClick={() => executeActions([
                  ['action/save', ['clickCount'], 0]
                ])}
                className="button small secondary"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Tag Manager Demo */}
          <div className="demo-card">
            <h3>Tag Manager Demo</h3>
            <div className="tag-input">
              <input
                type="text"
                value={state.currentTag}
                placeholder="Enter a tag"
                onInput={(e) => executeActions([
                  ['action/save', ['currentTag'], 'event/target.value']
                ], e)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && state.currentTag.trim()) {
                    executeActions([
                      ['action/push', ['tags'], state.currentTag.trim()],
                      ['action/save', ['currentTag'], '']
                    ], e);
                  }
                }}
              />
              <button
                onClick={() => executeActions([
                  ['action/batch', [
                    ['action/push', ['tags'], state.currentTag.trim()],
                    ['action/save', ['currentTag'], '']
                  ]]
                ])}
                disabled={!state.currentTag.trim()}
                className="button small"
              >
                Add Tag
              </button>
            </div>

            <div className="tags">
              {state.tags.map((tag, index) => (
                <span key={index} className="tag">
                  {tag}
                  <button
                    onClick={() => executeActions([
                      ['action/remove', ['tags'], tag]
                    ])}
                    className="tag-remove"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>

            {state.tags.length > 0 && (
              <button
                onClick={() => executeActions([
                  ['action/save', ['tags'], []]
                ])}
                className="button small secondary"
              >
                Clear All Tags
              </button>
            )}
          </div>

          {/* Auto-save Status */}
          <div className="demo-card">
            <h3>Auto-save Status</h3>
            {isLoading('auto-save') && (
              <p className="loading">Saving draft...</p>
            )}
            {getData('auto-save')?.saved && (
              <p className="success">
                Last saved: {new Date(getData('auto-save').timestamp).toLocaleTimeString()}
              </p>
            )}
            <small>Try typing in the username field to see auto-save in action</small>
          </div>
        </section>

        {/* State Inspector */}
        <section className="debug-section">
          <h2>State Inspector</h2>
          <details>
            <summary>View Current State</summary>
            <pre className="state-display">
              {JSON.stringify(state, null, 2)}
            </pre>
          </details>
        </section>

      </main>
    </div>
  );
}

export default App;
