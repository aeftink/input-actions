import { useMemo, type JSX } from 'react';
import { StoreProvider, useStateMachine } from '@input-actions/core';
import { appBindings } from './bindings';
import { createAsyncHandlers } from './handlers';
import { checkoutMachine } from './machine';
import { store } from './store';
import AddressStep from './components/AddressStep';
import CartStep from './components/CartStep';
import ConfirmedStep from './components/ConfirmedStep';
import FailedStep from './components/FailedStep';
import MachineInspector from './components/MachineInspector';
import PaymentStep from './components/PaymentStep';
import ReviewStep from './components/ReviewStep';
import ShippingStep from './components/ShippingStep';
import StepIndicator from './components/StepIndicator';
import SubmittingStep from './components/SubmittingStep';
import type { CheckoutMode } from './types';

export default function App() {
  const asyncHandlers = useMemo(() => createAsyncHandlers(store), []);

  return (
    <StoreProvider
      store={store}
      asyncHandlers={asyncHandlers}
      stateMachines={[checkoutMachine]}
      bindings={appBindings}
    >
      <div className="page">
        <header className="page-header">
          <h1>Checkout</h1>
          <p className="hint">
            One state machine, six modes. The wizard's next/back controls,
            data validity gates, async fetches, and the failure-recovery
            path are all expressed as data. Open Redux DevTools to
            time-travel through the transitions.
          </p>
        </header>
        <StepIndicator />
        <main className="wizard">
          <CurrentStep />
        </main>
        <MachineInspector />
      </div>
    </StoreProvider>
  );
}

const STEP_COMPONENTS: Record<CheckoutMode, () => JSX.Element> = {
  cart: CartStep,
  address: AddressStep,
  shipping: ShippingStep,
  payment: PaymentStep,
  review: ReviewStep,
  submitting: SubmittingStep,
  confirmed: ConfirmedStep,
  failed: FailedStep,
};

function CurrentStep() {
  const { currentMode } = useStateMachine('checkout');
  const Step = STEP_COMPONENTS[currentMode as CheckoutMode] ?? CartStep;
  return <Step />;
}
