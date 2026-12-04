import {
    createSimpleStore,
    executeActions as executeActionsCore,
    configureLogging,
    LogLevel,
    Store,
    StoreProvider,
    useDispatch,
    useStore,
} from '@input-actions/core';
import {
    createReduxStore,
    ensureReduxToolkitLoaded,
} from '@input-actions/redux';
import {
    createZustandStore,
    ensureZustandLoaded,
} from '@input-actions/zustand';
import React, { useState } from 'react';
import './App.css';
import ShoppingCart from './components/ShoppingCart.tsx';
import StateInspector from './components/StateInspector.tsx';
import StoreSelector from './components/StoreSelector.tsx';
import TodoList from './components/TodoList.tsx';
import UserProfileForm from './components/UserProfileForm.tsx';

// Enable debug logging to see what's happening
configureLogging({ level: LogLevel.DEBUG });

// Initial application state
const initialState = {
  // User profile data
  user: {
    name: '',
    email: '',
    bio: '',
    preferences: {
      theme: 'light',
      notifications: true,
      language: 'en'
    }
  },

  // Shopping cart
  cart: {
    items: [] as Array<{id: string, name: string, price: number, quantity: number}>,
    discount: 0,
    total: 0
  },

  // Todo list
  todos: {
    items: [] as Array<{id: string, text: string, completed: boolean, createdAt: number}>,
    filter: 'all' as 'all' | 'active' | 'completed',
    newTodoText: ''
  },

  // UI state
  ui: {
    activeTab: 'profile' as 'profile' | 'cart' | 'todos',
    sidebarOpen: true,
    loading: false
  }
};

type StoreType = 'simple' | 'redux' | 'zustand';

function App() {
  const [storeType, setStoreType] = useState<StoreType>('simple');
  const [store, setStore] = useState<Store>(() => createSimpleStore(initialState));
  const [storeError, setStoreError] = useState<string | null>(null);
  const [isReduxReady, setIsReduxReady] = useState(false);
  const [isZustandReady, setIsZustandReady] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);

  // Async store creation with proper error handling
  const createStoreOfType = async (type: StoreType, state: any): Promise<Store | null> => {
    setIsInitializing(true);
    setStoreError(null);

    try {
      switch (type) {
        case 'redux':
          console.log('Attempting to create Redux store...');

          // Multiple checks to ensure Redux is really ready
          if (!isReduxReady) {
            console.log('Redux not ready, ensuring it\'s loaded...');
            const loaded = await ensureReduxToolkitLoaded();
            if (!loaded) {
              throw new Error('Redux Toolkit failed to load');
            }

            // Wait a bit more for good measure
            await new Promise(resolve => setTimeout(resolve, 50));
            setIsReduxReady(true);
          }

          console.log('Redux ready, creating store with state:', state);
          const reduxStore = await createReduxStore(state);
          console.log('✅ Redux store created successfully:', reduxStore);
          console.log('Redux store initial state:', reduxStore.getState());
          return reduxStore;

        case 'zustand':
          console.log('Attempting to create Zustand store...');

          // Check Zustand is ready
          if (!isZustandReady) {
            console.log('Zustand not ready, ensuring it\'s loaded...');
            const loaded = await ensureZustandLoaded();
            if (!loaded) {
              throw new Error('Zustand failed to load');
            }

            await new Promise(resolve => setTimeout(resolve, 50));
            setIsZustandReady(true);
          }

          console.log('Zustand ready, creating store with state:', state);
          const zustandStore = await createZustandStore(state);
          console.log('✅ Zustand store created successfully:', zustandStore);
          console.log('Zustand store initial state:', zustandStore.getState());
          return zustandStore;

        case 'simple':
        default:
          console.log('Creating Simple store...');
          const simpleStore = createSimpleStore(state);
          console.log('✅ Simple store created successfully');
          return simpleStore;
      }
    } catch (error) {
      // @ts-expect-error type
      const errorMessage = `Failed to create ${type} store: ${error?.message}`;
      console.error(errorMessage, error);
      setStoreError(errorMessage);

      // Fallback to simple store
      console.log('Falling back to Simple store...');
      try {
        return createSimpleStore(state);
      } catch (fallbackError) {
        console.error('Even Simple store failed:', fallbackError);
        throw fallbackError;
      }
    } finally {
      setIsInitializing(false);
    }
  };

  // Handle store type changes
  const handleStoreChange = async (newStoreType: StoreType) => {
    console.log(`Switching from ${storeType} to ${newStoreType} store`);

    // Get current state to preserve it when switching stores
    const currentState = store.getState();
    console.log('Current state to preserve:', currentState);

    const newStore = await createStoreOfType(newStoreType, currentState);

    if (newStore) {
      setStore(newStore);
      setStoreType(newStoreType);
      console.log(`Successfully switched to ${newStoreType} store`);
    } else {
      console.error(`Failed to switch to ${newStoreType} store, keeping current store`);
    }
  };

  return (
    <StoreProvider store={store}>
      <div className="App">
        <header className="App-header">
          <h1>Input Actions - Global State Example</h1>
          <p>Demonstrating global state management with multiple store backends</p>

          {/* Loading indicator */}
          {isInitializing && (
            <div style={{
              background: '#e6f3ff',
              color: '#0066cc',
              padding: '10px',
              margin: '10px 0',
              borderRadius: '4px',
              fontSize: '14px'
            }}>
              🔄 Switching stores...
            </div>
          )}

          {/* Error display */}
          {storeError && (
            <div style={{
              background: '#ffe6e6',
              color: '#d00',
              padding: '10px',
              margin: '10px 0',
              borderRadius: '4px',
              fontSize: '14px'
            }}>
              <strong>Store Error:</strong> {storeError}
              <br />
              <small>Falling back to Simple store. Check console for details.</small>
            </div>
          )}

          {/* Status display */}
          <div style={{ margin: '10px 0', fontSize: '14px' }}>
            <strong>Current Store:</strong> {storeType}
            {storeError && <span style={{ color: '#d00' }}> (fallback)</span>}
            <br />
            <strong>Redux Ready:</strong> {isReduxReady ? '✅' : '❌'}
            <br />
            <strong>Zustand Ready:</strong> {isZustandReady ? '✅' : '❌'}
          </div>

          <StoreSelector
            currentStore={storeType}
            onStoreChange={handleStoreChange}
            // disabled={isInitializing}
          />
        </header>

        <main className="main-content">
          <aside className="sidebar">
            <nav className="nav-tabs">
              <TabButton tab="profile" />
              <TabButton tab="cart" />
              <TabButton tab="todos" />
            </nav>

            <StateInspector />
          </aside>

          <div className="content-area">
            <TabContent tab="profile">
              <UserProfileForm />
            </TabContent>

            <TabContent tab="cart">
              <ShoppingCart />
            </TabContent>

            <TabContent tab="todos">
              <TodoList />
            </TabContent>
          </div>
        </main>
      </div>
    </StoreProvider>
  );
}

// Helper components
function TabButton({ tab }: { tab: string }) {
  // Narrow subscription — these only care about activeTab.
  const currentTab = useStore<any, string>((s) => s.ui.activeTab);
  const dispatch = useDispatch();

  const tabLabels = {
    profile: 'User Profile',
    cart: 'Shopping Cart',
    todos: 'Todo List'
  };

  return (
    <button
      className={`tab-button ${currentTab === tab ? 'active' : ''}`}
      onClick={() => executeActionsCore([
        ['action/save', ['ui', 'activeTab'], tab]
      ], dispatch)}
    >
      {tabLabels[tab as keyof typeof tabLabels]}
    </button>
  );
}

function TabContent({ tab, children }: { tab: string, children: React.ReactNode }) {
  const activeTab = useStore<any, string>((s) => s.ui.activeTab);

  if (activeTab !== tab) {
    return null;
  }

  return <div className="tab-content">{children}</div>;
}

export default App;
