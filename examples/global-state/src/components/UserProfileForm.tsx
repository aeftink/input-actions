import { executeActions, useDispatch, useStore } from '@input-actions/core';

function UserProfileForm() {
  // Subscribe only to the user slice — cart/todo dispatches won't re-render
  // this form.
  const user = useStore<any, any>((s) => s.user);
  const dispatch = useDispatch();

  return (
    <div className="form-container">
      <h2>User Profile</h2>
      <p>This form demonstrates global state management with complex nested data structures.</p>

      <form className="profile-form">
        <div className="form-section">
          <h3>Basic Information</h3>

          <div className="form-row">
            <label>
              Full Name
              <input
                type="text"
                value={user.name}
                placeholder="Enter your full name"
                onInput={(e) => executeActions([
                  ['action/save', ['user', 'name'], 'event/target.value']
                ], dispatch, e)}
              />
            </label>
          </div>

          <div className="form-row">
            <label>
              Email Address
              <input
                type="email"
                value={user.email}
                placeholder="Enter your email"
                onInput={(e) => executeActions([
                  ['action/save', ['user', 'email'], 'event/target.value']
                ], dispatch, e)}
              />
            </label>
          </div>

          <div className="form-row">
            <label>
              Bio
              <textarea
                value={user.bio}
                placeholder="Tell us about yourself..."
                rows={4}
                onInput={(e) => executeActions([
                  ['action/save', ['user', 'bio'], 'event/target.value']
                ], dispatch, e)}
              />
              <small>{user.bio.length} characters</small>
            </label>
          </div>
        </div>

        <div className="form-section">
          <h3>Preferences</h3>

          <div className="form-row">
            <label>
              Theme
              <select
                value={user.preferences.theme}
                onChange={(e) => executeActions([
                  ['action/save', ['user', 'preferences', 'theme'], 'event/target.value']
                ], dispatch, e)}
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
                <option value="auto">Auto</option>
              </select>
            </label>
          </div>

          <div className="form-row">
            <label>
              Language
              <select
                value={user.preferences.language}
                onChange={(e) => executeActions([
                  ['action/save', ['user', 'preferences', 'language'], 'event/target.value']
                ], dispatch, e)}
              >
                <option value="en">English</option>
                <option value="es">Español</option>
                <option value="fr">Français</option>
                <option value="de">Deutsch</option>
              </select>
            </label>
          </div>

          <div className="form-row">
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={user.preferences.notifications}
                onChange={(e) => executeActions([
                  ['action/toggle', ['user', 'preferences', 'notifications']]
                ], dispatch, e)}
              />
              Enable notifications
            </label>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            onClick={() => executeActions([
              ['action/save', ['user'], {
                name: '',
                email: '',
                bio: '',
                preferences: {
                  theme: 'light',
                  notifications: true,
                  language: 'en'
                }
              }]
            ], dispatch)}
            className="button secondary"
          >
            Reset Profile
          </button>

          <button
            type="button"
            onClick={() => executeActions([
              ['action/save', ['ui', 'loading'], true]
            ], dispatch)}
            className="button primary"
            disabled={!user.name || !user.email}
          >
            Save Profile
          </button>
        </div>
      </form>

      <div className="profile-preview">
        <h3>Profile Preview</h3>
        <div className="preview-card">
          <div className="preview-field">
            <strong>Name:</strong> {user.name || 'Not set'}
          </div>
          <div className="preview-field">
            <strong>Email:</strong> {user.email || 'Not set'}
          </div>
          <div className="preview-field">
            <strong>Bio:</strong> {user.bio || 'No bio provided'}
          </div>
          <div className="preview-field">
            <strong>Theme:</strong> {user.preferences.theme}
          </div>
          <div className="preview-field">
            <strong>Language:</strong> {user.preferences.language}
          </div>
          <div className="preview-field">
            <strong>Notifications:</strong> {user.preferences.notifications ? 'Enabled' : 'Disabled'}
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserProfileForm;
