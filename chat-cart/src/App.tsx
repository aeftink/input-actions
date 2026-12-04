import { StoreProvider } from '@input-actions/core';
import Chat from './components/Chat';
import Cart from './components/Cart';
import { asyncHandlers, cartMachine, chatMachine, store } from './store';

export default function App() {
  return (
    <StoreProvider
      store={store}
      asyncHandlers={asyncHandlers}
      stateMachines={[chatMachine, cartMachine]}
    >
      <div className="app">
        <header className="app-header">
          <h1>Chat &amp; Cart</h1>
          <p>
            Two state machines sharing one store. The chat composer uses{' '}
            <code>useLocalActions</code> for its draft; the rest is global.
          </p>
        </header>
        <main className="panels">
          <Chat />
          <Cart />
        </main>
      </div>
    </StoreProvider>
  );
}
