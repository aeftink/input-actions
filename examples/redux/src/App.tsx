import {
    Logger,
    LogLevel,
    StoreProvider,
    useGlobalState
} from 'input-actions';
import { useEffect, useRef, useState } from 'react';
import './App.css';
import DevTools from './components/DevTools';
import ProjectManagement from './components/ProjectManagement';
import StateInspector from './components/StateInspector';
import UserDashboard from './components/UserDashboard';
import { createAppStore, type AppStore, type StoreInstance } from './store';

// Enable debug logging to see Redux actions
Logger.setGlobalConfig({ level: LogLevel.DEBUG });

function App() {
  const storeRef = useRef<StoreInstance | null>(null);
  const [isStoreReady, setIsStoreReady] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Initialize Redux store
  useEffect(() => {
    const initStore = async () => {
      try {
        console.log('🚀 Initializing Redux store...');
        const store = await createAppStore();
        console.log('✅ Redux store created successfully');

        // Store in ref for stable reference
        storeRef.current = store;
        setIsStoreReady(true);
        setError(null);
      } catch (err) {
        console.error('❌ Failed to create Redux store:', err);
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setIsInitializing(false);
      }
    };

    initStore();
  }, []);

  // Show loading state
  if (isInitializing) {
    return (
      <div className="app-loading">
        <div className="loading-spinner"></div>
        <h2>🔄 Initializing Redux Store...</h2>
        <p>Setting up Redux Toolkit with input-actions integration</p>
      </div>
    );
  }

  // Show error state
  if (error || !isStoreReady || !storeRef.current) {
    return (
      <div className="app-error">
        <h2>❌ Redux Store Error</h2>
        <p>{error || 'Failed to initialize store'}</p>
        <button onClick={() => window.location.reload()}>
          🔄 Retry
        </button>
      </div>
    );
  }

  return (
    <StoreProvider store={storeRef.current}>
      <div className="App">
        <Header />
        <main className="app-main">
          <Sidebar />
          <Content />
        </main>
        <ReduxDevToolsIndicator />
      </div>
    </StoreProvider>
  );
}

// Header component using useGlobalState with proper typing
function Header() {
  const { state, actions } = useGlobalState<AppStore>();

  return (
    <header className="app-header">
      <div className="header-content">
        <div className="header-left">
          <h1>📊 Redux Project Manager</h1>
          <p>Powered by input-actions + Redux Toolkit</p>
        </div>

        <div className="header-center">
          <input
            type="search"
            placeholder="Search projects..."
            value={state.projects.searchQuery}
            onInput={actions([
              ['action/save', ['projects', 'searchQuery'], 'event/target.value']
            ])}
            className="global-search"
          />
        </div>

        <div className="header-right">
          <div className="user-info">
            <span className="user-name">
              {state.user.profile.name || 'Anonymous User'}
            </span>
            <div className="user-stats">
              <span>🏗️ {state.projects.items.length} projects</span>
              <span>✅ {state.user.stats.tasksCompleted} tasks done</span>
            </div>
          </div>

          <button
            onClick={actions([
              ['action/toggle', ['ui', 'sidebarOpen']]
            ])}
            className="sidebar-toggle"
            title={state.ui.sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          >
            {state.ui.sidebarOpen ? '👈' : '👉'}
          </button>
        </div>
      </div>
    </header>
  );
}

// Sidebar navigation using useGlobalState with proper typing
function Sidebar() {
  const { state, actions } = useGlobalState<AppStore>();

  if (!state.ui.sidebarOpen) {
    return null;
  }

  const tabs = [
    { id: 'dashboard', label: '📊 Dashboard', icon: '📊' },
    { id: 'projects', label: '🏗️ Projects', icon: '🏗️' },
    { id: 'devtools', label: '🛠️ DevTools', icon: '🛠️' }
  ] as const;

  return (
    <aside className="app-sidebar">
      <nav className="sidebar-nav">
        <h3>Navigation</h3>
        <ul>
          {tabs.map(tab => (
            <li key={tab.id}>
              <button
                onClick={actions([
                  ['action/save', ['ui', 'activeTab'], tab.id]
                ])}
                className={`nav-tab ${state.ui.activeTab === tab.id ? 'active' : ''}`}
              >
                <span className="tab-icon">{tab.icon}</span>
                <span className="tab-label">{tab.label}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <div className="theme-selector">
          <h4>🎨 Theme</h4>
          <select
            value={state.user.profile.preferences.theme}
            onChange={actions([
              ['action/save', ['user', 'profile', 'preferences', 'theme'], 'event/target.value']
            ])}
            className="theme-select"
          >
            <option value="light">☀️ Light</option>
            <option value="dark">🌙 Dark</option>
            <option value="auto">🤖 Auto</option>
          </select>
        </div>
      </div>
    </aside>
  );
}

// Main content area with routing
function Content() {
  const { state } = useGlobalState<AppStore>();

  const renderContent = () => {
    switch (state.ui.activeTab) {
      case 'dashboard':
        return <UserDashboard />;
      case 'projects':
        return <ProjectManagement />;
      case 'devtools':
        return <DevTools />;
      default:
        return <UserDashboard />;
    }
  };

  return (
    <div className="app-content">
      {renderContent()}
      <StateInspector />
    </div>
  );
}

// Redux DevTools indicator
function ReduxDevToolsIndicator() {
  return (
    <div className="redux-indicator">
      <span title="Redux DevTools Available">🔧 Redux DevTools</span>
    </div>
  );
}

export default App;
