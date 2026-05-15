import { useStateMachine } from '@input-actions/core';
import type { CheckoutMode } from '../types';

const STEPS: { mode: CheckoutMode; label: string }[] = [
  { mode: 'cart', label: 'Cart' },
  { mode: 'address', label: 'Address' },
  { mode: 'shipping', label: 'Shipping' },
  { mode: 'payment', label: 'Payment' },
  { mode: 'review', label: 'Review' },
  { mode: 'confirmed', label: 'Confirmed' },
];

const STEP_ORDER: CheckoutMode[] = [
  'cart',
  'address',
  'shipping',
  'payment',
  'review',
  'submitting',
  'confirmed',
];

/**
 * Linear progress strip across the top. Reads the FSM's `currentMode` via
 * `useStateMachine` and highlights the active step plus everything before it.
 * `submitting` and `failed` are derived: submitting maps to "review still
 * active," failed maps to "payment is the recovery point."
 */
export default function StepIndicator() {
  const { currentMode } = useStateMachine('checkout');
  const idx = stepIndex(currentMode as CheckoutMode);

  return (
    <ol className="steps">
      {STEPS.map((step, i) => (
        <li
          key={step.mode}
          className={
            i < idx ? 'step done' : i === idx ? 'step active' : 'step'
          }
        >
          <span className="step-dot">{i + 1}</span>
          <span className="step-label">{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

function stepIndex(mode: CheckoutMode): number {
  if (mode === 'failed') return 3; // payment-recovery position
  if (mode === 'submitting') return 4; // review-in-flight position
  return STEP_ORDER.indexOf(mode);
}
