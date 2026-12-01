import { HamburgerMenuIcon, MagnifyingGlassIcon } from '@radix-ui/react-icons';
import { Badge, Box, Button, Flex, Heading, IconButton, Text, TextField } from '@radix-ui/themes';
import {
    Action,
    configureLogging,
    LogLevel,
    StoreProvider,
    useExecuteActions,
    useStore
} from '@input-actions/core';
import { useEffect, useRef, useState } from 'react';
import DevTools from './components/DevTools';
import ProjectManagement from './components/ProjectManagement';
import StateInspector from './components/StateInspector';
import UserDashboard from './components/UserDashboard';
import { createAppStore, type AppStore, type StoreInstance } from './store';

// Enable debug logging to see Redux actions
configureLogging({ level: LogLevel.DEBUG });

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
      <Box
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px'
        }}
      >
        <Text size="6" weight="bold">🔄 Initializing Redux Store...</Text>
        <Text size="3" color="gray">Setting up Redux Toolkit with input-actions integration</Text>
      </Box>
    );
  }

  // Show error state
  if (error || !isStoreReady || !storeRef.current) {
    return (
      <Box
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px'
        }}
      >
        <Heading size="6" color="red">❌ Redux Store Error</Heading>
        <Text>{error || 'Failed to initialize store'}</Text>
        <Button onClick={() => window.location.reload()}>
          🔄 Retry
        </Button>
      </Box>
    );
  }

  return (
    <StoreProvider store={storeRef.current}>
      <Box style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
        <Header />
        <Flex style={{ flex: 1 }}>
          <Sidebar />
          <Content />
        </Flex>
        <ReduxDevToolsIndicator />
      </Box>
    </StoreProvider>
  );
}

// Header reads across three slices — split into selector calls per slice so
// e.g. a tab change doesn't re-render the search input.
function Header() {
  const projects = useStore<AppStore, AppStore['projects']>((s) => s.projects);
  const user = useStore<AppStore, AppStore['user']>((s) => s.user);
  const sidebarOpen = useStore<AppStore, boolean>((s) => s.ui.sidebarOpen);
  const exec = useExecuteActions();
  const actions = (list: Action[]) => () => exec(list);

  return (
    <Box
      style={{
        borderBottom: '1px solid var(--gray-6)',
        background: 'var(--color-panel)',
        position: 'sticky',
        top: 0,
        zIndex: 100
      }}
      p="4"
    >
      <Flex align="center" justify="between" gap="4">
        <Box>
          <Heading size="6" mb="1">📊 Redux Project Manager</Heading>
          <Text size="2" color="gray">Powered by input-actions + Redux Toolkit</Text>
        </Box>

        <Box style={{ flex: 1, maxWidth: '400px' }}>
          <TextField.Root
            placeholder="Search projects..."
            value={projects.searchQuery}
            onChange={(e) => actions([
              ['action/save', ['projects', 'searchQuery'], e.target.value]
            ])()}
          >
            <TextField.Slot>
              <MagnifyingGlassIcon height="16" width="16" />
            </TextField.Slot>
          </TextField.Root>
        </Box>

        <Flex align="center" gap="4">
          <Box style={{ textAlign: 'right' }}>
            <Text size="3" weight="medium">
              {user.profile.name || 'Anonymous User'}
            </Text>
            <Flex gap="3" mt="1">
              <Badge variant="soft" color="blue">
                🏗️ {projects.items.length} projects
              </Badge>
              <Badge variant="soft" color="green">
                ✅ {user.stats.tasksCompleted} tasks done
              </Badge>
            </Flex>
          </Box>

          <IconButton
            variant="soft"
            onClick={actions([
              ['action/toggle', ['ui', 'sidebarOpen']]
            ])}
            title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
          >
            <HamburgerMenuIcon />
          </IconButton>
        </Flex>
      </Flex>
    </Box>
  );
}

// Sidebar navigation
function Sidebar() {
  const ui = useStore<AppStore, AppStore['ui']>((s) => s.ui);
  const theme = useStore<AppStore, string>(
    (s) => s.user.profile.preferences.theme,
  );
  const exec = useExecuteActions();
  const actions = (list: Action[]) => () => exec(list);

  if (!ui.sidebarOpen) {
    return null;
  }

  const tabs = [
    { id: 'dashboard', label: 'Dashboard', icon: '📊' },
    { id: 'projects', label: 'Projects', icon: '🏗️' },
    { id: 'devtools', label: 'DevTools', icon: '🛠️' }
  ] as const;

  return (
    <Box
      style={{
        width: '280px',
        borderRight: '1px solid var(--gray-6)',
        background: 'var(--color-panel)'
      }}
      p="4"
    >
      <Box mb="6">
        <Heading size="4" mb="3">Navigation</Heading>
        <Flex direction="column" gap="2">
          {tabs.map(tab => (
            <Button
              key={tab.id}
              variant={ui.activeTab === tab.id ? "solid" : "ghost"}
              onClick={actions([
                ['action/save', ['ui', 'activeTab'], tab.id]
              ])}
              style={{ justifyContent: 'flex-start' }}
            >
              <Text mr="2">{tab.icon}</Text>
              {tab.label}
            </Button>
          ))}
        </Flex>
      </Box>

      <Box>
        <Heading size="3" mb="3">🎨 Theme</Heading>
        <select
          value={theme}
          onChange={(e) => actions([
            ['action/save', ['user', 'profile', 'preferences', 'theme'], e.target.value]
          ])()}
          style={{
            width: '100%',
            padding: '8px',
            borderRadius: 'var(--radius-2)',
            border: '1px solid var(--gray-7)',
            background: 'var(--color-surface)',
            color: 'var(--gray-12)'
          }}
        >
          <option value="light">☀️ Light</option>
          <option value="dark">🌙 Dark</option>
          <option value="auto">🤖 Auto</option>
        </select>
      </Box>
    </Box>
  );
}

// Main content area with routing
function Content() {
  const activeTab = useStore<AppStore, AppStore['ui']['activeTab']>(
    (s) => s.ui.activeTab,
  );

  const renderContent = () => {
    switch (activeTab) {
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
    <Box style={{ flex: 1 }} p="6">
      {renderContent()}
      <StateInspector />
    </Box>
  );
}

// Redux DevTools indicator
function ReduxDevToolsIndicator() {
  return (
    <Box
      style={{
        position: 'fixed',
        bottom: '16px',
        right: '16px',
        zIndex: 1000
      }}
    >
      <Badge variant="soft" color="violet">
        🔧 Redux DevTools
      </Badge>
    </Box>
  );
}

export default App;
