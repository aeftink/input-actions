import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// The store is a module singleton, so each test loads a fresh copy of the app.
async function renderApp() {
  vi.resetModules();
  const { default: App } = await import('./App');
  render(<App />);
}

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('chat', () => {
  test('sending drives the chat machine idle -> sending -> idle and appends the message', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await renderApp();
    expect(screen.getByText('No messages yet — say hi.')).toBeTruthy();
    expect(screen.getByText('idle')).toBeTruthy();

    const send = screen.getByRole('button', { name: 'Send' });
    expect(send).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByPlaceholderText('Type a message…'), {
      target: { value: 'hello there' },
    });
    fireEvent.click(send);

    // The local draft clears immediately; the global machine is now sending.
    expect(screen.getByText('sending')).toBeTruthy();
    const input = screen.getByPlaceholderText('Sending…');
    expect(input).toHaveProperty('disabled', true);
    expect(input).toHaveProperty('value', '');

    // sendMessage resolves after a simulated 600ms request.
    await advance(600);
    expect(screen.getByText('hello there')).toBeTruthy();
    expect(screen.getByText('idle')).toBeTruthy();
    expect(screen.queryByText('No messages yet — say hi.')).toBeNull();
  });

  test('a failed send moves the machine to error and Dismiss returns to idle', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.05);
    await renderApp();
    fireEvent.change(screen.getByPlaceholderText('Type a message…'), {
      target: { value: 'will fail' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    await advance(600);

    expect(screen.getByText('error')).toBeTruthy();
    expect(screen.getByText(/Send failed: Server unavailable/)).toBeTruthy();
    expect(screen.queryByText('will fail')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.getByText('idle')).toBeTruthy();
    expect(screen.queryByText(/Send failed/)).toBeNull();
  });
});

describe('cart', () => {
  test('full checkout walks the cart machine and confirmed clears the cart', async () => {
    await renderApp();
    expect(screen.getByText('browsing')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Review Cart →' })).toHaveProperty(
      'disabled',
      true,
    );

    const [addWidget, addGadget] = screen.getAllByRole('button', { name: 'Add' });
    fireEvent.click(addWidget);
    fireEvent.click(addWidget);
    fireEvent.click(addGadget);
    expect(screen.getByText('3 items in cart')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Review Cart →' }));
    expect(screen.getByText('reviewing')).toBeTruthy();
    expect(screen.getByText('×2')).toBeTruthy();
    expect(screen.getByText('Total: $45')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Checkout →' }));
    expect(screen.getByText('Ready to place your order?')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Place Order' }));
    expect(screen.getByText('processing')).toBeTruthy();
    expect(screen.getByText('Placing your order…')).toBeTruthy();

    // placeOrder resolves after a simulated 1s request.
    await advance(1000);
    expect(screen.getByText('confirmed')).toBeTruthy();
    expect(screen.getByText('Order confirmed')).toBeTruthy();
    expect(screen.getByText('Total: $45')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Continue Shopping' }));
    expect(screen.getByText('browsing')).toBeTruthy();
    expect(screen.getByText('0 items in cart')).toBeTruthy();
  });

  test('stepping back from review and checkout keeps the cart contents', async () => {
    await renderApp();
    fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[2]);
    fireEvent.click(screen.getByRole('button', { name: 'Review Cart →' }));
    fireEvent.click(screen.getByRole('button', { name: 'Checkout →' }));
    expect(screen.getByText('checkout')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '← Back' }));
    expect(screen.getByText('reviewing')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '← Keep Shopping' }));
    expect(screen.getByText('browsing')).toBeTruthy();
    expect(screen.getByText('1 item in cart')).toBeTruthy();
  });

  test('the two machines are independent: a pending chat send leaves the cart alone', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    await renderApp();
    fireEvent.change(screen.getByPlaceholderText('Type a message…'), {
      target: { value: 'hi' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Add' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Review Cart →' }));

    expect(screen.getByText('sending')).toBeTruthy();
    expect(screen.getByText('reviewing')).toBeTruthy();
    await advance(600);
    expect(screen.getByText('idle')).toBeTruthy();
    expect(screen.getByText('reviewing')).toBeTruthy();
  });
});
