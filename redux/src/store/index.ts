// store/index.ts - Redux Store Creation and Setup

import { Store } from '@input-actions/core';
import { createReduxStore } from '@input-actions/redux';
import { initialState } from './initialState';
import { AppState } from './types';

/**
 * Create the application Redux store
 * Returns a typed store instance compatible with input-actions
 */
export async function createAppStore(): Promise<Store<AppState>> {
  try {
    console.log('🏪 Creating Redux store with initial state:', initialState);

    const store = await createReduxStore<AppState>(initialState);

    console.log('✅ Redux store created successfully');
    console.log('🔧 Redux DevTools enabled');

    return store;
  } catch (error) {
    console.error('❌ Failed to create Redux store:', error);
    throw error;
  }
}

/**
 * Store instance type for TypeScript
 */
export type StoreInstance = Store<AppState>;

/**
 * Re-export types for convenience
 */
export { initialState } from './initialState';
export type * from './types';

