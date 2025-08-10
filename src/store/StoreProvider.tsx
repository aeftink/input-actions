import React, { createContext, useContext, useEffect, useState } from 'react';
import { Store, StoreContext } from './types';

// Create React context for the store
const StoreReactContext = createContext<StoreContext | null>(null);

/**
 * Provider component that makes the store available to child components
 */
export const StoreProvider: React.FC<{
  store: Store;
  children: React.ReactNode;
}> = ({ store, children }) => {
  return (
    <StoreReactContext.Provider value={{ store }}>
      {children}
    </StoreReactContext.Provider>
  );
};

/**
 * Hook to access the current state from any store implementation
 */
export const useStore = <TState = any>(): TState => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }

  const [state, setState] = useState<TState>(context.store.getState());

  useEffect(() => {
    const unsubscribe = context.store.subscribe((newState: TState) => {
      setState(newState);
    });

    return unsubscribe;
  }, [context.store]);

  return state;
};

/**
 * Hook to get the dispatch function
 */
export const useDispatch = () => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error('useDispatch must be used within a StoreProvider');
  }

  return context.store.dispatch;
};
