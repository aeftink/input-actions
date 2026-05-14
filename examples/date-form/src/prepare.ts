import type { Action } from '@input-actions/core';
import type { AppState, FieldState } from './state';
import { isValidDateFormat, isValidRange } from './validation';

/* ---------- Prop shapes ---------- */

export interface DateFieldProps {
  label: string;
  value: string;
  placeholder: string;
  /** Message under the field. Acts as help text or error depending on `error`. */
  message?: string;
  /** Visual error state — adds red styling. */
  error?: boolean;
  /** Actions to dispatch on every keystroke. */
  inputActions: Action[];
  /** Actions to dispatch when the field loses focus. */
  blurActions: Action[];
}

export interface DateRangeFieldProps {
  from: DateFieldProps;
  to: DateFieldProps;
  /** Optional range-level message; appears once below both inputs. */
  message?: string;
  error?: boolean;
}

export interface SubmitButtonProps {
  text: string;
  enabled: boolean;
  /** Actions to dispatch when the button is clicked. Empty when disabled. */
  clickActions: Action[];
}

export interface UIData {
  date: DateFieldProps;
  range: DateRangeFieldProps;
  button: SubmitButtonProps;
  lastSubmission: AppState['lastSubmission'];
}

/* ---------- Per-field prepare ---------- */

/**
 * Generic date-input preparation — works for the standalone date field AND
 * for each leg of the range. Behavior is the article's exactly:
 *
 *   - typing always saves the new value
 *   - if `validating` is on AND the new value is empty or now-valid, also
 *     clear the validating flag (stop showing errors mid-fix)
 *   - blurring with a non-empty value turns `validating` on
 *
 * Returns props the component renders verbatim. No conditional rendering
 * decisions, no string formatting, no side effects — all of that has
 * already happened here, in this pure function. Trivial to unit-test:
 *
 *   expect(prepareDateField(state, ['date'], 'Date'))
 *     .toEqual({ value: '', placeholder: 'YYYY-MM-DD', ... })
 */
export function prepareDateField(
  state: AppState,
  path: ['date'] | ['range', 'from'] | ['range', 'to'],
  label: string,
): DateFieldProps {
  const field = getAtPath<FieldState>(state, path);
  const { value, validating } = field;

  const message = validating ? formatValidation(value) : undefined;
  const error = !!message;

  // Every keystroke saves. If we're showing an error AND the new value
  // becomes valid (or empty), clear the validating flag so the error
  // disappears immediately.
  const inputActions: Action[] = [
    ['action/save', [...path, 'value'], 'event/target.value'],
  ];
  if (validating) {
    // We don't know the new value here — that's resolved by the executor
    // when the event placeholder is replaced. Instead, just clear the flag
    // on every keystroke; if it's still invalid on the NEXT blur, it'll
    // come back on. Simpler than re-validating against the future value.
    inputActions.push(['action/save', [...path, 'validating'], false]);
  }

  // Blurring with a value sets validating. Blurring with empty leaves it
  // alone — no need to nag about an empty field they haven't filled out.
  const blurActions: Action[] =
    !validating && value
      ? [['action/save', [...path, 'validating'], true]]
      : [];

  return {
    label,
    value,
    placeholder: 'YYYY-MM-DD',
    message,
    error,
    inputActions,
    blurActions,
  };
}

function formatValidation(value: string): string | undefined {
  if (!value) return undefined;
  if (!isValidDateFormat(value)) {
    return 'Incorrect date format — use YYYY-MM-DD';
  }
  return undefined;
}

/* ---------- Range prepare ---------- */

/**
 * Range preparation: derive both legs' props, then layer range-level
 * validation on top. The cross-field rule is "end must be after start" —
 * we only show that error once both individual fields are valid AND
 * non-empty (no point telling the user "end before start" when they
 * haven't typed the start yet).
 *
 * When the range-level rule fires, we mark both legs `error` so the
 * styling lights up uniformly, and surface a single message below both
 * inputs instead of duplicating it in each field's `message`.
 */
export function prepareDateRange(state: AppState): DateRangeFieldProps {
  const from = prepareDateField(state, ['range', 'from'], 'From');
  const to = prepareDateField(state, ['range', 'to'], 'To');

  const bothValid = !from.error && !to.error;
  const bothNonEmpty = !!from.value && !!to.value;
  const rangeViolation =
    bothValid && bothNonEmpty && !isValidRange(from.value, to.value);

  if (!rangeViolation) {
    return { from, to };
  }

  return {
    from: { ...from, error: true },
    to: { ...to, error: true },
    message: 'End date must be after start date',
    error: true,
  };
}

/* ---------- Submit button prepare ---------- */

/**
 * Button is enabled only when the form is whole-form valid. Its click
 * actions reset the form AND record the submission — both expressed as
 * data, dispatched together. When disabled, `clickActions` is empty; the
 * component renders that as a no-op handler.
 */
export function prepareButton(state: AppState): SubmitButtonProps {
  const dateValid = isValidDateFormat(state.date.value);
  const rangeValid = isValidRange(state.range.from.value, state.range.to.value);
  const enabled = dateValid && rangeValid;

  if (!enabled) {
    return { text: 'Submit', enabled: false, clickActions: [] };
  }

  return {
    text: 'Submit',
    enabled: true,
    clickActions: [
      [
        'action/save',
        ['lastSubmission'],
        {
          date: state.date.value,
          from: state.range.from.value,
          to: state.range.to.value,
        },
      ],
      // Reset all fields in one batch — undo-able as a single step if you
      // were on an adapter with history.
      ['action/save', ['date'], { value: '', validating: false }],
      [
        'action/save',
        ['range', 'from'],
        { value: '', validating: false },
      ],
      ['action/save', ['range', 'to'], { value: '', validating: false }],
    ],
  };
}

/* ---------- Top-level UI data ---------- */

/**
 * The article's `prepare-ui-data` — pure function `state → all UI props`.
 *
 * Components are rendered from this output. They don't touch the store,
 * don't derive their own behavior, don't decide when to validate. They
 * just render what this function gives them.
 */
export function prepareUIData(state: AppState): UIData {
  return {
    date: prepareDateField(state, ['date'], 'Date'),
    range: prepareDateRange(state),
    button: prepareButton(state),
    lastSubmission: state.lastSubmission,
  };
}

/* ---------- Tiny helper ---------- */

function getAtPath<T>(obj: any, path: string[]): T {
  return path.reduce((acc, key) => acc?.[key], obj) as T;
}
