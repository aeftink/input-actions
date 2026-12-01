'use client';

import { useRef, type ReactNode } from 'react';
import { useDispatch } from './StoreProvider.js';
import type { Action } from '../types.js';

/**
 * Merges a batch of server-fetched actions into the existing store on first
 * render. Used by SSR routes that fetch data after the store was created at
 * a parent level — e.g. Next App Router pages whose layout owns the
 * <StoreProvider> but each page fetches its own slice of data.
 *
 * Why dispatch during render (not in `useEffect`):
 *
 * - During SSR this runs on the server too, so server-rendered HTML
 *   already reflects the hydrated state. The client then re-runs with the
 *   same actions and lands on the same state — no "flash of empty state."
 * - A `useRef` guard ensures actions fire exactly once per mount, including
 *   under Strict Mode's double-invoke.
 * - `action/save` is idempotent: re-dispatching the same payload yields the
 *   same state. So even in pathological re-render scenarios there's no
 *   correctness risk, only a redundant pass.
 *
 * Place it inside a route's server component, wrapping the client tree:
 *
 *   <HydrateStore actions={[
 *     ['action/batch', banks.map(b => ['action/save', ['bankAccounts', b.id], b])],
 *   ]}>
 *     <BanksClient />
 *   </HydrateStore>
 * @beta Experimental. App Router behaviour is still being confirmed (roadmap M3).
 */
export function HydrateStore({
  actions,
  children,
}: {
  actions: Action[];
  children?: ReactNode;
}) {
  const dispatch = useDispatch();
  const hydrated = useRef(false);
  if (!hydrated.current) {
    hydrated.current = true;
    for (const a of actions) dispatch(a);
  }
  return <>{children}</>;
}
