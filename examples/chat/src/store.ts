import {
  createReduxStoreSync,
  ensureReduxToolkitLoaded,
} from '@input-actions/redux';
import { initialState } from './initialState';
import type { AppState } from './types';

// Wait for the adapter's dynamic @reduxjs/toolkit import to resolve before
// constructing the sync store. Vite is configured with target: esnext so the
// top-level await transpiles cleanly.
await ensureReduxToolkitLoaded();
export const store = createReduxStoreSync<AppState>(initialState);
