import { createStore } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
import { AsyncHandlers } from '@input-actions/core';
import { createJotaiStoreSync, ensureJotaiLoaded } from '@input-actions/jotai';

/* ---------- one Jotai store, two consumers ---------- */

// Shared Jotai store. Both the input-actions adapter AND the vanilla Jotai
// atoms below use this same store — subscriptions stay coherent across both
// APIs. `Provider` (from `jotai/react`) in App.tsx hands it to `useAtom`;
// `StoreProvider` (from input-actions) hands it to `useStore` / `useDispatch`.
export const jotaiStore = createStore();

/* ---------- Jotai-native: persisted preferences ---------- */
// `atomWithStorage` is Jotai's built-in localStorage adapter. The library
// writes through on every change and reads on first mount — no manual
// rehydration. This is the kind of capability the Jotai ecosystem brings
// for free; input-actions wouldn't add primitives for this.

export type Theme = 'light' | 'dark' | 'auto';
export type Language = 'en' | 'es' | 'fr';

export const themeAtom = atomWithStorage<Theme>(
  'ia-jotai-example:theme',
  'auto',
);

export const languageAtom = atomWithStorage<Language>(
  'ia-jotai-example:language',
  'en',
);

/* ---------- input-actions: structured app state ---------- */

export interface AppState {
  profile: {
    name: string;
    email: string;
    avatar: string;
  };
  _async: Record<string, unknown>;
}

const initialState: AppState = {
  profile: { name: '', email: '', avatar: '' },
  _async: {},
};

export const asyncHandlers: AsyncHandlers = {
  saveProfile: async (
    profile: AppState['profile'],
    opts: { signal: AbortSignal },
  ) => {
    // Simulate a network call.
    await new Promise<void>((resolve, reject) => {
      const t = setTimeout(resolve, 800);
      opts.signal.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new Error('aborted'));
      });
    });
    if (!profile.email.includes('@')) {
      throw new Error('Invalid email');
    }
    return {
      data: profile,
      successActions: [
        ['action/save', ['profile', 'savedAt'], Date.now()],
      ],
    };
  },
};

/* ---------- create the input-actions adapter on the shared Jotai store ----- */

// Wait for the adapter's dynamic Jotai import to finish before using the
// sync factory. Top-level await keeps `store` typed as a value (not a
// promise) for the rest of the app.
await ensureJotaiLoaded();
export const store = createJotaiStoreSync<AppState>(initialState, {
  store: jotaiStore,
});
