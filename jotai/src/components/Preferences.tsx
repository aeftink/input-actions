import { useAtom } from 'jotai';
import { languageAtom, themeAtom } from '../store';

/**
 * Preferences panel driven by **vanilla Jotai** — no input-actions code in
 * here. The two atoms use `atomWithStorage` from `jotai/utils`, so values
 * round-trip through `localStorage` automatically. Reload the page and the
 * choices stick.
 *
 * This is the Jotai-side payoff: drop in `atomWithStorage` (or any other
 * Jotai utility — `atomWithObservable`, `atomWithReducer`, atomFamilies,
 * Jotai devtools) and it composes cleanly with the action-driven state.
 */
export default function Preferences() {
  const [theme, setTheme] = useAtom(themeAtom);
  const [language, setLanguage] = useAtom(languageAtom);

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>Preferences</h2>
        <span className="badge persisted">persisted</span>
      </header>

      <label>
        Theme
        <select
          value={theme}
          onChange={(e) => setTheme(e.target.value as typeof theme)}
        >
          <option value="auto">Auto</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>

      <label>
        Language
        <select
          value={language}
          onChange={(e) => setLanguage(e.target.value as typeof language)}
        >
          <option value="en">English</option>
          <option value="es">Español</option>
          <option value="fr">Français</option>
        </select>
      </label>

      <p className="hint">
        These values are read from and written to <code>localStorage</code>{' '}
        via Jotai's <code>atomWithStorage</code>. Reload the page and the
        selections persist.
      </p>
    </section>
  );
}
