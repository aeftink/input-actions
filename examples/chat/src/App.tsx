import { useEffect, useMemo } from 'react';
import {
  StoreProvider,
  useDispatch,
  useStateMachine,
} from '@input-actions/core';
import { appBindings } from './bindings';
import { createAsyncHandlers } from './handlers';
import { connectionMachine } from './machine';
import { startIncomingTicker, startPresenceTicker } from './mockBackend';
import { store } from './store';
import ChannelList from './components/ChannelList';
import Composer from './components/Composer';
import ConnectionBar from './components/ConnectionBar';
import MessageView from './components/MessageView';
import NewChannelModal from './components/NewChannelModal';
import OutboxPanel from './components/OutboxPanel';
import PresencePanel from './components/PresencePanel';
import SearchBar from './components/SearchBar';

export default function App() {
  // Handlers close over the store; rebuilt once.
  const asyncHandlers = useMemo(() => createAsyncHandlers(store), []);

  return (
    <StoreProvider
      store={store}
      asyncHandlers={asyncHandlers}
      stateMachines={[connectionMachine]}
      bindings={appBindings}
    >
      <Tickers />
      <NewChannelModal />
      <div className="app">
        <ConnectionBar />
        <div className="body">
          <aside className="sidebar">
            <ChannelList />
            <PresencePanel />
            <OutboxPanel />
          </aside>
          <main className="main">
            <SearchBar />
            <MessageView />
            <Composer />
          </main>
        </div>
      </div>
    </StoreProvider>
  );
}

/**
 * Background side effects that simulate a server. Lives inside the provider
 * so they have access to dispatch + machine state. Tickers only run while
 * `connection.mode === 'connected'` so the demo's disconnected state feels
 * real (nothing arrives, nothing typing).
 */
function Tickers() {
  const dispatch = useDispatch();
  const { currentMode } = useStateMachine('connection');

  useEffect(() => {
    if (currentMode !== 'connected') return;
    const stopMessages = startIncomingTicker((m) => {
      dispatch(['action/push', ['messagesByChannel', m.channelId], m]);
    });
    const stopPresence = startPresenceTicker((userId, name, typing) => {
      dispatch(['action/save', ['presence', userId], { userId, name, typing }]);
    });
    return () => {
      stopMessages();
      stopPresence();
    };
  }, [currentMode, dispatch]);

  return null;
}
