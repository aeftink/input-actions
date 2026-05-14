/**
 * State shape for the date form.
 *
 * Mirrors the Johansen article's design exactly:
 *   - each field has both `value` and `validating` — a flag that controls
 *     whether validation feedback is shown. The flag is OFF while the user
 *     is still typing and only turns ON when they blur the field. Once on,
 *     it turns back OFF if the value becomes valid (we stop nagging once
 *     they've fixed it; we don't re-nag until the next blur).
 *
 * This is the entire state of the app. There is no other state — no
 * component-local `useState`, no refs, no closures over `errors`. Every
 * piece of behavior derives from this object via the pure functions in
 * `prepare.ts`.
 */
export interface FieldState {
  value: string;
  validating: boolean;
}

export interface AppState {
  date: FieldState;
  range: {
    from: FieldState;
    to: FieldState;
  };
  /** Set when the form is successfully submitted. Renders confirmation. */
  lastSubmission: { date: string; from: string; to: string } | null;
}

export const initialState: AppState = {
  date: { value: '', validating: false },
  range: {
    from: { value: '', validating: false },
    to: { value: '', validating: false },
  },
  lastSubmission: null,
};
