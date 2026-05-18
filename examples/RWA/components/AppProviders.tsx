'use client';

import { useMemo, type ReactNode } from 'react';
import { StoreProvider, type Store } from '@input-actions/core';
import { createReduxStoreSync } from '@input-actions/redux';
import { appBindings } from '@/lib/bindings';
import { createAsyncHandlers } from '@/lib/handlers';
import { newTxMachine } from '@/lib/machines';
import { buildInitialState } from '@/lib/state';
import type { AppState, InitialAppData } from '@/lib/types';

/**
 * Client root that bridges SSR-fetched data into the input-actions store.
 *
 * - **Redux adapter, sync-constructed.** `createReduxStoreSync` is
 *   synchronous (the `@reduxjs/toolkit` peer dep is statically imported by
 *   the adapter), so the store can be created during render with no
 *   top-level await, no loader state, and no SSR hydration race.
 * - **Per-session store.** `useMemo` holds the store across re-renders so
 *   it survives Strict Mode double-mount; a hard navigation that remounts
 *   the authenticated layout creates a fresh one.
 * - **Handlers + bindings + machines wired here** so every authenticated
 *   page gets the same dispatch surface without ceremony.
 *
 * `initialData` is the JSON payload the layout serialised from
 * `readSession()` + `pageFeed()`. Per-page server data (banks, tx detail,
 * etc.) is merged in via `<HydrateStore>` from each page's server
 * component — see `@input-actions/core`'s `HydrateStore`.
 */
export default function AppProviders({
  initialData,
  children,
}: {
  initialData: InitialAppData;
  children: ReactNode;
}) {
  const store = useMemo<Store<AppState>>(
    () => createReduxStoreSync<AppState>(buildInitialState(initialData)),
    // Initial data identity is stable across re-renders of the same
    // layout. We don't depend on inner fields — once the store is set up,
    // dispatches own subsequent updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const asyncHandlers = useMemo(() => createAsyncHandlers(store), [store]);

  return (
    <StoreProvider
      store={store}
      asyncHandlers={asyncHandlers}
      stateMachines={[newTxMachine]}
      bindings={appBindings}
    >
      {children}
    </StoreProvider>
  );
}
