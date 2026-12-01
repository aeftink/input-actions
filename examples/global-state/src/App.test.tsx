import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-15T12:00:00Z'));
  // The app turns on DEBUG logging and logs every store switch.
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.spyOn(console, 'info').mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Backend = 'simple' | 'redux' | 'zustand';
const backendLabel: Record<Backend, string> = {
  simple: 'Simple Store',
  redux: 'Redux Store',
  zustand: 'Zustand Store',
};

const currentBackend = () =>
  screen.getByText((_, el) => el?.tagName === 'P' && (el.textContent ?? '').startsWith('Current: ')).textContent;

// Store creation for Redux/Zustand waits a simulated 50ms before swapping in.
async function switchTo(backend: Backend) {
  fireEvent.click(screen.getByText(backendLabel[backend]));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(50);
  });
  expect(currentBackend()).toBe(`Current: ${backendLabel[backend]}`);
}

const openTab = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const type = (placeholder: string, value: string) =>
  fireEvent.input(screen.getByPlaceholderText(placeholder), { target: { value } });
// "Label:" <strong> followed by the value, e.g. the profile preview fields.
const field = (label: string) => screen.getByText(label).parentElement?.textContent;
// Inspector / todo stats render as a label span next to a value span.
const inspectorStat = (label: string) => screen.getByText(label).nextElementSibling?.textContent;
const todoStat = (label: string) =>
  screen.getAllByText(label).find((el) => el.classList.contains('stat-label'))?.previousElementSibling
    ?.textContent;
const summary = (label: string) => screen.getByText(label).nextElementSibling?.textContent;

describe('global state across backends', () => {
  test.each<Backend>(['simple', 'redux', 'zustand'])(
    'the same actions drive profile, cart and todos on the %s backend',
    async (backend) => {
      render(<App />);
      if (backend !== 'simple') await switchTo(backend);

      // action/save on nested paths and action/toggle
      type('Enter your full name', 'Ada Lovelace');
      type('Enter your email', 'ada@example.com');
      fireEvent.change(screen.getByRole('combobox', { name: /^Theme/ }), { target: { value: 'dark' } });
      fireEvent.click(screen.getByRole('checkbox', { name: 'Enable notifications' }));
      expect(field('Name:')).toBe('Name: Ada Lovelace');
      expect(field('Theme:')).toBe('Theme: dark');
      expect(field('Notifications:')).toBe('Notifications: Disabled');
      expect(screen.getByRole('button', { name: 'Save Profile' })).toHaveProperty('disabled', false);

      // action/push into an array, then a recomputed save
      openTab('Shopping Cart');
      const [addLaptop] = screen.getAllByRole('button', { name: 'Add to Cart' });
      fireEvent.click(addLaptop);
      fireEvent.click(addLaptop);
      expect(screen.getByText('Cart Items (1)')).toBeTruthy();
      expect(summary('Subtotal:')).toBe('$1999.98');
      expect(inspectorStat('Cart Items:')).toBe('1');

      // action/batch (push + clear input)
      openTab('Todo List');
      type('What needs to be done?', 'Write tests');
      fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));
      expect(screen.getByText('Write tests')).toBeTruthy();
      expect(screen.getByPlaceholderText('What needs to be done?')).toHaveProperty('value', '');
      expect(inspectorStat('Todos:')).toBe('1');
    },
  );

  test('state is preserved when hot-swapping between backends', async () => {
    render(<App />);
    type('Enter your full name', 'Grace Hopper');
    openTab('Shopping Cart');
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to Cart' })[1]);

    await switchTo('redux');
    expect(screen.getByText('Redux Ready:').parentElement?.textContent).toContain('Redux Ready: ✅');
    expect(screen.getByText('Mouse', { selector: '.cart-item h4' })).toBeTruthy();

    // Mutate on Redux, then carry it over to Zustand.
    fireEvent.click(screen.getByRole('button', { name: '+' }));
    await switchTo('zustand');
    expect(screen.getByText('2', { selector: '.quantity' })).toBeTruthy();
    expect(summary('Subtotal:')).toBe('$59.98');

    await switchTo('simple');
    openTab('User Profile');
    expect(screen.getByPlaceholderText('Enter your full name')).toHaveProperty('value', 'Grace Hopper');
  });
});

describe('profile', () => {
  test('reset restores the default profile', () => {
    render(<App />);
    type('Enter your full name', 'Ada');
    type('Tell us about yourself...', 'Mathematician');
    expect(screen.getByText('13 characters')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: /^Language/ }), { target: { value: 'fr' } });
    expect(field('Language:')).toBe('Language: fr');

    fireEvent.click(screen.getByRole('button', { name: 'Reset Profile' }));
    expect(field('Name:')).toBe('Name: Not set');
    expect(field('Bio:')).toBe('Bio: No bio provided');
    expect(field('Language:')).toBe('Language: en');
    expect(screen.getByRole('button', { name: 'Save Profile' })).toHaveProperty('disabled', true);
  });
});

describe('shopping cart', () => {
  test('adds, adjusts quantities, removes and clears items', () => {
    render(<App />);
    openTab('Shopping Cart');
    expect(screen.getByText('Your cart is empty. Add some products!')).toBeTruthy();

    const add = screen.getAllByRole('button', { name: 'Add to Cart' });
    fireEvent.click(add[0]); // Laptop
    fireEvent.click(add[1]); // Mouse
    fireEvent.click(add[1]);
    expect(screen.getByText('Cart Items (2)')).toBeTruthy();
    expect(summary('Subtotal:')).toBe('$1059.97');
    expect(summary('Total:')).toBe('$1059.97');

    // Decrementing to zero removes the line.
    const mouse = screen.getByText('Mouse', { selector: '.cart-item h4' }).closest('.cart-item') as HTMLElement;
    fireEvent.click(mouse.querySelector('.quantity-btn') as HTMLElement);
    fireEvent.click(mouse.querySelector('.quantity-btn') as HTMLElement);
    expect(screen.getByText('Cart Items (1)')).toBeTruthy();
    expect(summary('Subtotal:')).toBe('$999.99');

    fireEvent.click(screen.getByRole('button', { name: 'Clear Cart' }));
    expect(screen.getByText('Your cart is empty. Add some products!')).toBeTruthy();
    expect(inspectorStat('Cart Items:')).toBe('0');
  });

  test('a discount applies to the total, capped at 50%', () => {
    render(<App />);
    openTab('Shopping Cart');
    fireEvent.click(screen.getAllByRole('button', { name: 'Add to Cart' })[0]); // Laptop, $999.99
    const discount = screen.getByLabelText('Discount (%)');

    fireEvent.change(discount, { target: { value: '10' } });
    expect(screen.getByText('Discount (10%):')).toBeTruthy();
    expect(summary('Total:')).toBe('$899.99');

    fireEvent.change(discount, { target: { value: '80' } });
    expect(discount).toHaveProperty('value', '50');
  });
});

describe('store selector', () => {
  test('clicking a radio button switches the store once', async () => {
    render(<App />);
    const log = vi.mocked(console.log);
    log.mockClear();
    fireEvent.click(document.querySelector('input[type=radio][value=redux]')!);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(currentBackend()).toBe('Current: Redux Store');
    const switches = log.mock.calls.filter(([msg]) => String(msg).startsWith('Switching from'));
    expect(switches).toHaveLength(1);
  });
});

describe('todo list', () => {
  test('adds todos, completes them, filters and clears completed', () => {
    render(<App />);
    openTab('Todo List');
    const input = screen.getByPlaceholderText('What needs to be done?');

    type('What needs to be done?', 'Buy milk');
    fireEvent.click(screen.getByRole('button', { name: 'Add Todo' }));
    // Todo ids come from Date.now(); move the clock so the two ids differ.
    vi.advanceTimersByTime(1);
    type('What needs to be done?', 'Walk dog');
    fireEvent.keyPress(input, { key: 'Enter', code: 'Enter', charCode: 13 });
    expect(todoStat('Total')).toBe('2');

    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    expect(todoStat('Active')).toBe('1');
    expect(todoStat('Completed')).toBe('1');

    fireEvent.click(screen.getByRole('button', { name: 'Active' }));
    expect(screen.queryByText('Buy milk')).toBeNull();
    expect(screen.getByText('Walk dog')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Completed' }));
    expect(screen.getByText('Buy milk')).toBeTruthy();
    expect(screen.queryByText('Walk dog')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Completed (1)' }));
    expect(screen.getByText('No completed todos yet.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.click(screen.getByRole('button', { name: 'Mark All Complete' }));
    expect(todoStat('Completed')).toBe('1');
    fireEvent.click(screen.getByRole('button', { name: 'Clear All' }));
    expect(screen.getByText('No todos yet. Add one above!')).toBeTruthy();
  });
});
