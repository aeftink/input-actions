import {
  createReduxStore,
  createSimpleStore,
  createZustandStore,
  enableDebugLogging,
  executeActions as executeActionsCore,
  Store,
  StoreProvider,
  useDispatch,
  useStore
} from 'input-actions';
import React, { useState } from 'react';
import './App.css';
import ShoppingCart from './components/ShoppingCart.tsx';
import StateInspector from './components/StateInspector.tsx';
import StoreSelector from './components/StoreSelector.tsx';
import TodoList from './components/TodoList.tsx';
import UserProfileForm from './components/UserProfileForm.tsx';

enableDebugLogging();
// Logger.setGlobalConfig({
//   level: LogLevel.DEBUG,
//   enableTimestamp: true,
//   colorize: true
// });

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

  // Create new store when type changes
  const handleStoreChange = (newStoreType: StoreType) => {
    setStoreType(newStoreType);

    // Get current state to preserve it when switching stores
    const currentState = store.getState();

    let newStore: Store;
    switch (newStoreType) {
      case 'redux':
        newStore = createReduxStore(currentState);
        break;
      case 'zustand':
        newStore = createZustandStore(currentState);
        break;
      case 'simple':
      default:
        newStore = createSimpleStore(currentState);
        break;
    }

    setStore(newStore);
  };

  return (
    <StoreProvider store={store}>
      <div className="App">
        <header className="App-header">
          <h1>Input Actions - Global State Example</h1>
          <p>Demonstrating global state management with multiple store backends</p>

          <StoreSelector
            currentStore={storeType}
            onStoreChange={handleStoreChange}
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
  const state = useStore();
  const dispatch = useDispatch();

  const tabLabels = {
    profile: 'User Profile',
    cart: 'Shopping Cart',
    todos: 'Todo List'
  };

  const currentTab = state.ui.activeTab;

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
  const state = useStore();

  if (state.ui.activeTab !== tab) {
    return null;
  }

  return <div className="tab-content">{children}</div>;
}

export default App;
