import React, { createContext, useCallback, useContext, useSyncExternalStore } from 'react';
import { executeActions } from '../core/executeActions';
import { Action } from '../types';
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
 * Uses React's useSyncExternalStore for optimal performance
 */
export const useStore = <TState = any>(): TState => {
  const context = useContext(StoreReactContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }

  // Use React's built-in useSyncExternalStore for optimal performance
  // No duplicate state, direct subscription to store
  return useSyncExternalStore(
    context.store.subscribe,
    context.store.getState,
    context.store.getState // Server snapshot (SSR)
  );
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

/**
 * Enhanced hook that returns state, actions factory, and dispatch
 * Provides the same interface as useLocalActions for perfect symmetry
 */
export const useGlobalState = <TState = any>() => {
  const state = useStore<TState>();
  const dispatch = useDispatch();

  const actions = useCallback((actionList: Action[]) =>
    (event?: React.SyntheticEvent) => executeActions(actionList, dispatch, event),
    [dispatch]
  );

  return { state, actions, dispatch };
};
