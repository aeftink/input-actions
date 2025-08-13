import { Action, useGlobalState } from 'input-actions';
import { useState } from 'react';
import type { AppStore } from '../store';

function DevTools() {
  const { state, actions } = useGlobalState<AppStore>();
  const [actionHistory, setActionHistory] = useState<string[]>([]);
  const [customAction, setCustomAction] = useState('');

  // Test actions for demonstration
  const testActions = [
    {
      name: 'Simple Save',
      description: 'Save a value to user name',
      action: () => {
        const timestamp = Date.now();
        logAction(`save(['user', 'profile', 'name'], 'Test User ${timestamp}')`);
        actions([
          ['action/save', ['user', 'profile', 'name'], `Test User ${timestamp}`]
        ])();
      }
    },
    {
      name: 'Toggle Sidebar',
      description: 'Toggle the sidebar visibility',
      action: () => {
        logAction(`toggle(['ui', 'sidebarOpen'])`);
        actions([
          ['action/toggle', ['ui', 'sidebarOpen']]
        ])();
      }
    },
    {
      name: 'Increment Counter',
      description: 'Increment login count by 5',
      action: () => {
        logAction(`increment(['user', 'stats', 'loginCount'], 5)`);
        actions([
          ['action/increment', ['user', 'stats', 'loginCount'], 5]
        ])();
      }
    },
    {
      name: 'Batch Operations',
      description: 'Multiple actions in one batch',
      action: () => {
        logAction('batch([save, increment, push])');
        actions([
          ['action/batch', [
            ['action/save', ['user', 'profile', 'email'], 'batch@test.com'],
            ['action/increment', ['user', 'stats', 'tasksCompleted'], 3],
            ['action/push', ['ui', 'notifications'], {
              id: Date.now().toString(),
              type: 'info',
              message: 'Batch operation completed!',
              timestamp: new Date().toISOString(),
              read: false
            }]
          ]]
        ])();
      }
    },
    {
      name: 'Complex Nested Update',
      description: 'Update deeply nested preferences',
      action: () => {
        logAction(`save(['user', 'profile', 'preferences', 'theme'], 'auto')`);
        actions([
          ['action/save', ['user', 'profile', 'preferences', 'theme'], 'auto']
        ])();
      }
    },
    {
      name: 'Array Manipulation',
      description: 'Add and remove projects',
      action: () => {
        const newProject = {
          id: `test-${Date.now()}`,
          name: 'DevTools Test Project',
          description: 'Created from DevTools for testing',
          status: 'planning' as const,
          priority: 'medium' as const,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          tags: ['test', 'devtools'],
          progress: 25
        };

        logAction(`push(['projects', 'items'], newProject)`);
        actions([
          ['action/push', ['projects', 'items'], newProject]
        ])();
      }
    },
    {
      name: 'Reset Section',
      description: 'Reset user profile to initial state',
      action: () => {
        logAction(`reset(['user', 'profile'])`);
        actions([
          ['action/reset', ['user', 'profile']]
        ])();
      }
    }
  ];

  const logAction = (actionName: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setActionHistory(prev => [...prev, `[${timestamp}] ${actionName}`]);
  };

  const executeCustomAction = () => {
    if (!customAction.trim()) return;

    try {
      // Parse the custom action string as JSON
      const parsedAction = JSON.parse(customAction);
      logAction(`custom: ${customAction}`);
      actions([parsedAction])();
      setCustomAction('');
    } catch (error) {
      alert(`Invalid action format: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const clearHistory = () => {
    setActionHistory([]);
  };

  return (
    <div className="dev-tools">
      <div className="devtools-header">
        <h2>🛠️ Redux DevTools</h2>
        <p>Test Redux integration with input-actions. Actions are dispatched to Redux store and visible in Redux DevTools.</p>
      </div>

      <div className="devtools-grid">
        {/* Test Actions */}
        <div className="devtools-card">
          <h3>🧪 Test Actions</h3>
          <p>Click these buttons to test different action types with Redux:</p>

          <div className="test-actions">
            {testActions.map((test, index) => (
              <div key={index} className="test-action">
                <button
                  onClick={test.action}
                  className="test-action-btn"
                >
                  {test.name}
                </button>
                <p className="test-description">{test.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Custom Action */}
        <div className="devtools-card">
          <h3>⚙️ Custom Action</h3>
          <p>Write a custom action in JSON format:</p>

          <div className="custom-action">
            <textarea
              value={customAction}
              onChange={(e) => setCustomAction(e.target.value)}
              placeholder={`Example:
["action/save", ["user", "profile", "name"], "Custom Name"]

or

["action/batch", [
  ["action/save", ["test"], "value"],
  ["action/increment", ["counter"], 1]
]]`}
              className="custom-action-input"
              rows={6}
            />

            <div className="custom-action-controls">
              <button
                onClick={executeCustomAction}
                disabled={!customAction.trim()}
                className="execute-btn"
              >
                ⚡ Execute Action
              </button>

              <button
                onClick={() => setCustomAction('')}
                className="clear-btn"
              >
                🧹 Clear
              </button>
            </div>
          </div>
        </div>

        {/* Action History */}
        <div className="devtools-card">
          <h3>📜 Action History</h3>
          <div className="history-controls">
            <button
              onClick={clearHistory}
              className="clear-history-btn"
              disabled={actionHistory.length === 0}
            >
              🗑️ Clear History
            </button>
            <span className="history-count">
              {actionHistory.length} actions logged
            </span>
          </div>

          <div className="action-history">
            {actionHistory.length === 0 ? (
              <p className="empty-history">No actions logged yet. Try clicking a test action!</p>
            ) : (
              <ul className="history-list">
                {actionHistory.slice(-20).reverse().map((action, index) => (
                  <li key={index} className="history-item">
                    <code>{action}</code>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Redux Info */}
        <div className="devtools-card">
          <h3>🔧 Redux Integration Info</h3>

          <div className="redux-info">
            <div className="info-section">
              <h4>📊 Current State Size</h4>
              <ul>
                <li>Projects: {state.projects.items.length}</li>
                <li>Tasks: {state.tasks.items.length}</li>
                <li>Notifications: {state.ui.notifications.length}</li>
                <li>User Login Count: {state.user.stats.loginCount}</li>
              </ul>
            </div>

            <div className="info-section">
              <h4>🚀 Features Demonstrated</h4>
              <ul>
                <li>✅ useGlobalState hook</li>
                <li>✅ Redux Toolkit integration</li>
                <li>✅ Batch actions</li>
                <li>✅ Nested state updates</li>
                <li>✅ Array manipulation</li>
                <li>✅ Redux DevTools support</li>
              </ul>
            </div>

            <div className="info-section">
              <h4>🛠️ Redux DevTools</h4>
              <p>
                Open your browser's Redux DevTools to see all dispatched actions.
                Each input-action is converted to a Redux action with type
                <code>inputActions/executeAction</code>.
              </p>

              <div className="devtools-tips">
                <p><strong>💡 Tips:</strong></p>
                <ul>
                  <li>Use the time-travel debugging</li>
                  <li>Inspect action payloads</li>
                  <li>Monitor state changes</li>
                  <li>Export/import state snapshots</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Performance Metrics */}
        <div className="devtools-card">
          <h3>⚡ Performance Demo</h3>
          <p>Test performance with bulk operations:</p>

          <div className="performance-tests">
            <button
              onClick={() => {
                const start = performance.now();
                const actions_list: Action[] = [];

                // Create 100 projects at once
                for (let i = 0; i < 100; i++) {
                  actions_list.push([
                    'action/push',
                    ['projects', 'items'],
                    {
                      id: `bulk-${Date.now()}-${i}`,
                      name: `Bulk Project ${i + 1}`,
                      description: `Generated project ${i + 1}`,
                      status: 'planning',
                      priority: 'low',
                      createdAt: new Date().toISOString(),
                      updatedAt: new Date().toISOString(),
                      tags: ['bulk', 'performance'],
                      progress: Math.floor(Math.random() * 100)
                    }
                  ]);
                }

                actions([['action/batch', actions_list]])();

                const end = performance.now();
                logAction(`bulk-create-100-projects (${(end - start).toFixed(2)}ms)`);
              }}
              className="perf-test-btn"
            >
              🏗️ Create 100 Projects
            </button>

            <button
              onClick={() => {
                const start = performance.now();
                actions([
                  ['action/save', ['projects', 'items'], []]
                ])();
                const end = performance.now();
                logAction(`clear-all-projects (${(end - start).toFixed(2)}ms)`);
              }}
              className="perf-test-btn danger"
            >
              🗑️ Clear All Projects
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DevTools;
