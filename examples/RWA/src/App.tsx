import { useMemo } from 'react';
import { StoreProvider, useStateMachine, useStore } from '@input-actions/core';
import { appBindings } from './bindings';
import { createAsyncHandlers } from './handlers';
import { authMachine, newTxMachine } from './machines';
import { store } from './store';
import AuthScreen from './components/AuthScreen';
import BanksScreen from './components/BanksScreen';
import FeedScreen from './components/FeedScreen';
import IncomingTickerWatch from './components/IncomingTickerWatch';
import MachineInspector from './components/MachineInspector';
import NewTransaction from './components/NewTransaction';
import NotificationsPanel from './components/NotificationsPanel';
import OfferBanner from './components/OfferBanner';
import OfferExpiryWatch from './components/OfferExpiryWatch';
import TopBar from './components/TopBar';
import TransactionDetail from './components/TransactionDetail';
import type { AppState, TopView } from './types';

export default function App() {
  const asyncHandlers = useMemo(() => createAsyncHandlers(store), []);

  return (
    <StoreProvider
      store={store}
      asyncHandlers={asyncHandlers}
      stateMachines={[authMachine, newTxMachine]}
      bindings={appBindings}
    >
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const { currentMode: authMode } = useStateMachine('auth');
  if (authMode !== 'authenticated') return <AuthScreen />;
  return (
    <div className="app">
      <TopBar />
      <OfferBanner />
      <OfferExpiryWatch />
      <IncomingTickerWatch />
      <main className="content">
        <CurrentView />
      </main>
      <NotificationsPanel />
      <MachineInspector />
    </div>
  );
}

function CurrentView() {
  const view = useStore<AppState, TopView>((s) => s.view);
  switch (view) {
    case 'feed':   return <FeedScreen />;
    case 'detail': return <TransactionDetail />;
    case 'new-tx': return <NewTransaction />;
    case 'banks':  return <BanksScreen />;
    default:       return <FeedScreen />;
  }
}
