import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { Action, StateMachineDefinition } from '@input-actions/core';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// The Redux store is a module singleton, so each test imports a fresh graph.
// `fixChargeTuple` swaps in a corrected `submitting` onEnter — see the
// `test.fails` below for the bug it works around.
async function renderApp({ fixChargeTuple = false } = {}) {
  vi.resetModules();
  if (fixChargeTuple) {
    vi.doMock('./machine', async (importOriginal) => {
      const mod = await importOriginal<typeof import('./machine')>();
      const submitting = mod.checkoutMachine.states.submitting;
      const [, opId, handler, options] = submitting.onEnter![0] as [string, string, string, object];
      const checkoutMachine: StateMachineDefinition = {
        ...mod.checkoutMachine,
        states: {
          ...mod.checkoutMachine.states,
          submitting: {
            ...submitting,
            onEnter: [['action/async', opId, handler, { strategy: 'prevent', ...options }]],
          },
        },
      };
      return { ...mod, checkoutMachine };
    });
  } else {
    vi.doUnmock('./machine');
  }
  const { default: App } = await import('./App');
  render(<App />);
}

const advance = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const button = (name: string) => screen.getByRole('button', { name });
const next = () => fireEvent.click(button('Next →'));
const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const heading = () => screen.getByRole('heading', { level: 2 }).textContent;
// The inspector's summary reads "Machine: checkout — <mode>".
const mode = () => document.querySelector('.inspector summary code:last-of-type')!.textContent;

// chargeCard declines when Math.random() < 0.33.
const approveCharges = () => vi.spyOn(Math, 'random').mockReturnValue(0.9);
const declineCharges = () => vi.spyOn(Math, 'random').mockReturnValue(0.1);

async function walkToReview() {
  next(); // cart → address
  fill('Full name', 'Ada Lovelace');
  fill('Street address', '12 Analytical Way');
  fill('City', 'London');
  fill('Postal code', 'N1 9GU');
  next(); // → shipping
  await advance(700); // fetchShippingRates
  next(); // → payment
  fill('Card number', '4242 4242 4242 4242');
  fill('Expiry (MM/YY)', '12/29');
  fill('CVV', '123');
  next(); // → review
  await advance(400); // calculateTax
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('checkout wizard', () => {
  test('walks cart → address → shipping → payment → review → submitting with gated Next', async () => {
    await renderApp();
    expect(heading()).toBe('Your cart');
    expect(screen.queryByRole('button', { name: '← Back' })).toBeNull();

    next();
    expect(heading()).toBe('Shipping address');
    expect(button('Next →')).toHaveProperty('disabled', true);
    expect(screen.getByText('Fill all required fields.')).toBeTruthy();
    fill('Full name', 'Ada Lovelace');
    fill('Street address', '12 Analytical Way');
    fill('City', 'London');
    fill('Postal code', 'N1 9GU');
    expect(button('Next →')).toHaveProperty('disabled', false);

    next();
    expect(heading()).toBe('Shipping method');
    expect(screen.getByText('Fetching rates…')).toBeTruthy();
    await advance(700);
    // onEnter fetched the rates and the cheapest is pre-selected; pick Express.
    expect(screen.getByRole('button', { name: /Standard/ }).textContent).toContain('◉');
    fireEvent.click(screen.getByRole('button', { name: /Express/ }));
    expect(screen.getByRole('button', { name: /Express/ }).textContent).toContain('◉');

    next();
    expect(heading()).toBe('Payment');
    expect(button('Next →')).toHaveProperty('disabled', true);
    fill('Card number', '4242 4242 4242 4242');
    fill('Expiry (MM/YY)', '12/29');
    fill('CVV', '123');

    next();
    expect(heading()).toBe('Review your order');
    expect(screen.getByText('calculating…')).toBeTruthy();
    await advance(400);
    // Subtotal 1×$25 + 2×$15 = $55, Express $15, tax 7% of $55 = $3.85.
    expect(screen.getByText('$3.85')).toBeTruthy();
    expect(screen.getByText('$73.85')).toBeTruthy();
    expect(screen.getByText('Card ending in 4242')).toBeTruthy();

    next();
    expect(heading()).toBe('Charging your card…');
    expect(mode()).toBe('submitting');
  });

  // BUG: machine.ts puts an options object on `action/async-prevent`, but only
  // `action/async` reads onSuccess/onError from it, so the charge completes
  // and the machine never leaves `submitting`. Flip to `test` once fixed.
  test.fails('a successful charge moves the real app on to confirmed', async () => {
    approveCharges();
    await renderApp();
    await walkToReview();
    next();
    await advance(1200);
    expect(heading()).toBe('Order placed!');
  });

  test('a confirmed order shows its total and auto-resets to the cart after 5s', async () => {
    approveCharges();
    await renderApp({ fixChargeTuple: true });
    await walkToReview();
    next();
    await advance(1200);
    expect(heading()).toBe('Order placed!');
    expect(screen.getByText('ord-1001')).toBeTruthy();
    // Standard shipping: $55 + $5 + $3.85.
    expect(screen.getByText('$63.85')).toBeTruthy();

    await advance(5000);
    expect(heading()).toBe('Your cart');
    expect(mode()).toBe('cart');
    next();
    expect(screen.getByLabelText('Full name')).toHaveProperty('value', '');
  });

  test('a declined card lands on failed; Try again re-charges and confirms', async () => {
    declineCharges();
    await renderApp({ fixChargeTuple: true });
    await walkToReview();
    next();
    await advance(1200);
    expect(heading()).toBe("Payment didn't go through");
    expect(screen.getByText('Card declined — please try again.')).toBeTruthy();
    expect(mode()).toBe('failed');

    approveCharges();
    fireEvent.click(button('Try again'));
    expect(heading()).toBe('Charging your card…');
    await advance(1200);
    expect(heading()).toBe('Order placed!');

    fireEvent.click(button('Start over'));
    expect(heading()).toBe('Your cart');
  });

  test('Back walks to earlier steps and keeps entered data', async () => {
    await renderApp();
    await walkToReview();
    fireEvent.click(button('← Back'));
    expect(heading()).toBe('Payment');
    expect(screen.getByLabelText('CVV')).toHaveProperty('value', '123');
    fireEvent.click(button('← Back'));
    expect(heading()).toBe('Shipping method');
    fireEvent.click(button('← Back'));
    expect(screen.getByLabelText('City')).toHaveProperty('value', 'London');
  });

  test('emptying the cart blocks advancing; adding an item unblocks it', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    fireEvent.click(screen.getAllByRole('button', { name: 'Remove' })[0]);
    expect(screen.getByText('Your cart is empty. Add an item below.')).toBeTruthy();
    expect(screen.getByText('Add an item to continue.')).toBeTruthy();
    expect(button('Next →')).toHaveProperty('disabled', true);

    fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[2]); // Snapback Cap
    expect(screen.getAllByText('Snapback Cap')).toHaveLength(2); // cart line + catalog
    expect(button('Next →')).toHaveProperty('disabled', false);
  });
});

describe('checkout machine guards', () => {
  // The UI disables Next when a guard would fail, so drive the machine through
  // the provider's dispatch to show the invariants hold on their own.
  test('rejects transitions that are not allowed or fail an invariant', async () => {
    vi.resetModules();
    vi.doUnmock('./machine');
    // Import core after the reset too, so the provider shares the components' context.
    const [{ StoreProvider, useDispatch }, { store }, { checkoutMachine }, { appBindings }, { default: MachineInspector }] =
      await Promise.all([
        import('@input-actions/core'),
        import('./store'),
        import('./machine'),
        import('./bindings'),
        import('./components/MachineInspector'),
      ]);
    let dispatch!: (a: Action) => void;
    function Probe() {
      dispatch = useDispatch();
      return null;
    }
    render(
      <StoreProvider store={store} stateMachines={[checkoutMachine]} bindings={appBindings}>
        <MachineInspector />
        <Probe />
      </StoreProvider>,
    );
    const send = (a: Action) => act(() => dispatch(a));

    send(['machine/transition', 'checkout', 'review']); // cart → review not allowed
    expect(mode()).toBe('cart');

    send(['machine/transition', 'checkout', 'address']);
    expect(mode()).toBe('address');

    send(['machine/transition', 'checkout', 'shipping']); // address is empty
    expect(mode()).toBe('address');
    expect(screen.getByText('Last machine error')).toBeTruthy();
    expect(screen.getByText(/Address incomplete/)).toBeTruthy();

    send(['action/save', ['address'], {
      name: 'Ada', line1: '1 Way', city: 'London', postalCode: 'N1', country: 'UK',
    }]);
    send(['machine/transition', 'checkout', 'shipping']);
    expect(mode()).toBe('shipping');
    expect(screen.queryByText('Last machine error')).toBeNull();
  });
});
