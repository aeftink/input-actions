/**
 * Transient state. Entering `submitting` triggers the `chargeCard` async
 * via onEnter; the action's onSuccess / onError fields transition the
 * machine to `confirmed` or `failed`. The user sees a spinner while it
 * runs.
 */
export default function SubmittingStep() {
  return (
    <div className="step submitting">
      <div className="spinner" aria-hidden />
      <h2>Charging your card…</h2>
      <p className="hint">This usually takes a second.</p>
    </div>
  );
}
