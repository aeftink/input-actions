import { useGlobalState } from 'input-actions';
import type { AppStore } from '../store';

function UserDashboard() {
  const { state, actions } = useGlobalState<AppStore>();

  const handleProfileUpdate = () => {
    const timestamp = new Date().toISOString();

    // Demonstrate batch actions with Redux
    actions([
      ['action/batch', [
        ['action/increment', ['user', 'stats', 'loginCount'], 1],
        ['action/save', ['user', 'stats', 'lastLogin'], timestamp],
        ['action/push', ['ui', 'notifications'], {
          id: Date.now().toString(),
          type: 'success',
          message: 'Profile updated successfully!',
          timestamp,
          read: false
        }]
      ]]
    ])();
  };

  const quickActions = [
    {
      icon: '🏗️',
      label: 'Create Project',
      action: () => actions([
        ['action/save', ['ui', 'modal', 'isOpen'], true],
        ['action/save', ['ui', 'modal', 'type'], 'createProject']
      ])()
    },
    {
      icon: '📊',
      label: 'View Reports',
      action: () => actions([
        ['action/save', ['ui', 'activeTab'], 'projects']
      ])()
    },
    {
      icon: '⚙️',
      label: 'Settings',
      action: () => actions([
        ['action/toggle', ['ui', 'sidebarOpen']]
      ])()
    }
  ];

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h2>📊 Dashboard</h2>
        <p>Welcome back! Here's your project overview with Redux state management.</p>
      </div>

      <div className="dashboard-grid">
        {/* User Profile Card */}
        <div className="dashboard-card profile-card">
          <h3>👤 User Profile</h3>
          <div className="profile-form">
            <div className="form-group">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                type="text"
                value={state.user.profile.name}
                placeholder="Enter your name"
                onInput={actions([
                  ['action/save', ['user', 'profile', 'name'], 'event/target.value']
                ])}
              />
            </div>

            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={state.user.profile.email}
                placeholder="Enter your email"
                onInput={actions([
                  ['action/save', ['user', 'profile', 'email'], 'event/target.value']
                ])}
              />
            </div>

            <div className="form-group">
              <label htmlFor="role">Role</label>
              <select
                id="role"
                value={state.user.profile.role}
                onChange={actions([
                  ['action/save', ['user', 'profile', 'role'], 'event/target.value']
                ])}
              >
                <option value="guest">👥 Guest</option>
                <option value="user">👤 User</option>
                <option value="admin">👑 Admin</option>
              </select>
            </div>

            <div className="preferences-section">
              <h4>🎛️ Preferences</h4>
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={state.user.profile.preferences.notifications}
                    onChange={actions([
                      ['action/toggle', ['user', 'profile', 'preferences', 'notifications']]
                    ])}
                  />
                  Enable notifications
                </label>
              </div>

              <div className="form-group">
                <label htmlFor="language">Language</label>
                <select
                  id="language"
                  value={state.user.profile.preferences.language}
                  onChange={actions([
                    ['action/save', ['user', 'profile', 'preferences', 'language'], 'event/target.value']
                  ])}
                >
                  <option value="en">🇺🇸 English</option>
                  <option value="es">🇪🇸 Spanish</option>
                  <option value="fr">🇫🇷 French</option>
                  <option value="de">🇩🇪 German</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleProfileUpdate}
              className="update-button"
            >
              💾 Update Profile
            </button>
          </div>
        </div>

        {/* Stats Card */}
        <div className="dashboard-card stats-card">
          <h3>📈 Your Stats</h3>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{state.user.stats.loginCount}</div>
              <div className="stat-label">Logins</div>
              <button
                onClick={actions([
                  ['action/increment', ['user', 'stats', 'loginCount'], 1]
                ])}
                className="stat-action"
              >
                ➕
              </button>
            </div>

            <div className="stat-item">
              <div className="stat-value">{state.projects.items.length}</div>
              <div className="stat-label">Projects</div>
            </div>

            <div className="stat-item">
              <div className="stat-value">{state.user.stats.tasksCompleted}</div>
              <div className="stat-label">Tasks Done</div>
              <button
                onClick={actions([
                  ['action/increment', ['user', 'stats', 'tasksCompleted'], 1]
                ])}
                className="stat-action"
              >
                ➕
              </button>
            </div>

            <div className="stat-item">
              <div className="stat-value">
                {state.user.stats.lastLogin ?
                  new Date(state.user.stats.lastLogin).toLocaleDateString() : 'Never'
                }
              </div>
              <div className="stat-label">Last Login</div>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="dashboard-card actions-card">
          <h3>⚡ Quick Actions</h3>
          <div className="quick-actions">
            {quickActions.map((action, index) => (
              <button
                key={index}
                onClick={action.action}
                className="quick-action-btn"
              >
                <span className="action-icon">{action.icon}</span>
                <span className="action-label">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="dashboard-card activity-card">
          <h3>🔔 Recent Notifications</h3>
          <div className="notifications-list">
            {state.ui.notifications.length === 0 ? (
              <p className="empty-state">No notifications yet</p>
            ) : (
              state.ui.notifications
                .slice(-5) // Show last 5 notifications
                .reverse()
                .map(notification => (
                  <div
                    key={notification.id}
                    className={`notification-item ${notification.type} ${notification.read ? 'read' : 'unread'}`}
                  >
                    <div className="notification-content">
                      <span className="notification-message">{notification.message}</span>
                      <span className="notification-time">
                        {new Date(notification.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    {!notification.read && (
                      <button
                        onClick={actions([
                          ['action/save', ['ui', 'notifications'],
                            state.ui.notifications.map(n =>
                              n.id === notification.id ? { ...n, read: true } : n
                            )
                          ]
                        ])}
                        className="mark-read-btn"
                      >
                        ✓
                      </button>
                    )}
                  </div>
                ))
            )}
          </div>

          <button
            onClick={actions([
              ['action/save', ['ui', 'notifications'], []]
            ])}
            className="clear-notifications"
            disabled={state.ui.notifications.length === 0}
          >
            🗑️ Clear All
          </button>
        </div>

        {/* Redux State Demo */}
        <div className="dashboard-card redux-demo-card">
          <h3>🔧 Redux State Demo</h3>
          <p>These actions demonstrate Redux integration with useGlobalState:</p>

          <div className="demo-actions">
            <button
              onClick={actions([
                ['action/save', ['user', 'profile', 'name'], 'Redux User'],
                ['action/save', ['user', 'profile', 'email'], 'redux@example.com'],
                ['action/save', ['user', 'profile', 'role'], 'admin']
              ])}
              className="demo-btn"
            >
              🎭 Set Demo User
            </button>

            <button
              onClick={actions([
                ['action/reset', ['user', 'profile']]
              ])}
              className="demo-btn"
            >
              🔄 Reset Profile
            </button>

            <button
              onClick={actions([
                ['action/batch', [
                  ['action/increment', ['user', 'stats', 'projectsCreated'], 5],
                  ['action/increment', ['user', 'stats', 'tasksCompleted'], 20],
                  ['action/save', ['user', 'stats', 'lastLogin'], new Date().toISOString()]
                ]]
              ])}
              className="demo-btn"
            >
              📊 Boost Stats
            </button>
          </div>

          <div className="redux-info">
            <p>💡 <strong>Tip:</strong> Open Redux DevTools to see all actions being dispatched!</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default UserDashboard;
