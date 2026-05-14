import { useLocalActions } from '@input-actions/core';
import DateField from './components/DateField';
import DateRangeField from './components/DateRangeField';
import SubmitButton from './components/SubmitButton';
import { prepareUIData } from './prepare';
import { initialState } from './state';

/**
 * The app's whole composition. Three steps, no exceptions:
 *
 *   1. Hold one piece of state via `useLocalActions(initialState)`.
 *   2. Run `prepareUIData(state)` to derive every component's props.
 *   3. Render the components with those props, passing `executeActions`
 *      as the only behavioral connection (dispatches the action arrays
 *      each component received as data).
 *
 * Components never call `useState`. They never call `useStore`. They never
 * subscribe. They take props and render. All the interesting logic lives
 * in `prepare.ts` as pure functions — easy to test in isolation, easy to
 * change without touching components.
 */
export default function App() {
  const { state, executeActions } = useLocalActions(initialState);
  const ui = prepareUIData(state);

  return (
    <div className="app">
      <header>
        <h1>Date form</h1>
        <p>
          The same example from the Johansen and Omprakash articles —
          rebuilt with <code>input-actions</code>. Action tuples drive
          state changes; <code>prepareUIData</code> is the single
          pure-function bridge between business state and UI props.
        </p>
      </header>

      <main>
        <DateField {...ui.date} execute={executeActions} />
        <DateRangeField {...ui.range} execute={executeActions} />
        <SubmitButton {...ui.button} execute={executeActions} />

        {ui.lastSubmission && (
          <p className="confirmation">
            Submitted: date={ui.lastSubmission.date}, from=
            {ui.lastSubmission.from}, to={ui.lastSubmission.to}
          </p>
        )}
      </main>

      <details className="state-inspector">
        <summary>Inspect state</summary>
        <pre>{JSON.stringify(state, null, 2)}</pre>
      </details>
    </div>
  );
}
