import { Provider as JotaiProvider, useAtomValue } from 'jotai';
import { StoreProvider } from '@input-actions/core';
import Preferences from './components/Preferences';
import ProfileForm from './components/ProfileForm';
import { asyncHandlers, jotaiStore, store, themeAtom } from './store';

export default function App() {
  return (
    // Two providers, one underlying store. JotaiProvider lets `useAtom` find
    // the vanilla atoms; StoreProvider serves the input-actions hooks.
    <JotaiProvider store={jotaiStore}>
      <StoreProvider store={store} asyncHandlers={asyncHandlers}>
        <ThemedShell />
      </StoreProvider>
    </JotaiProvider>
  );
}

/**
 * Wraps the app shell and applies the persisted theme to `<body>`. This
 * component subscribes to the theme via Jotai's native `useAtomValue` —
 * not through input-actions — because `theme` lives as a Jotai atom, not
 * in the action-driven slice.
 */
function ThemedShell() {
  const theme = useAtomValue(themeAtom);
  const resolved = theme === 'auto' ? 'light' : theme;

  return (
    <div className={`app theme-${resolved}`} data-theme={resolved}>
      <header className="app-header">
        <h1>Jotai + input-actions</h1>
        <p>
          One Jotai store, two surfaces: <code>useAtom</code> for persisted
          preferences, <code>useStore</code> + <code>useDispatch</code> for
          action-driven profile state.
        </p>
      </header>
      <main className="panels">
        <ProfileForm />
        <Preferences />
      </main>
    </div>
  );
}
