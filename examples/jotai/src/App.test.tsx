import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// store.ts builds module-level singletons (the Jotai store and the adapter on
// it), so each test gets a fresh module graph and an empty localStorage.
type StoreModule = typeof import('./store');
let mod: StoreModule;
let App: typeof import('./App').default;

beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  mod = await import('./store');
  App = (await import('./App')).default;
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const type = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

const shell = (container: HTMLElement) =>
  container.querySelector('[data-theme]') as HTMLElement;

describe('jotai example', () => {
  test('profile fields are action-driven state on the shared Jotai store', () => {
    render(<App />);
    type('Your name', 'Ada');
    type('you@example.com', 'ada@example.com');

    expect(screen.getByPlaceholderText<HTMLInputElement>('Your name').value).toBe('Ada');
    expect(mod.store.getState().profile).toEqual({
      name: 'Ada',
      email: 'ada@example.com',
      avatar: '',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByPlaceholderText<HTMLInputElement>('Your name').value).toBe('');
    expect(mod.store.getState().profile.email).toBe('');
  });

  test('saving runs the async handler and reports success, then failure on a bad email', async () => {
    render(<App />);
    const save = screen.getByRole('button', { name: 'Save profile' });
    expect(save).toHaveProperty('disabled', true);

    type('you@example.com', 'ada@example.com');
    fireEvent.click(save);
    expect(screen.getByRole('button', { name: 'Saving…' })).toHaveProperty('disabled', true);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(screen.getByText('Saved successfully.')).toBeTruthy();
    expect(screen.getByText('success')).toBeTruthy();

    type('you@example.com', 'not-an-email');
    fireEvent.click(screen.getByRole('button', { name: 'Save profile' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(800);
    });
    expect(screen.getByText('Save failed: Invalid email')).toBeTruthy();
  });

  test('changing the theme select writes through atomWithStorage and re-themes the shell', () => {
    const { container } = render(<App />);
    expect(shell(container).dataset.theme).toBe('light'); // 'auto' resolves to light

    fireEvent.change(screen.getByRole('combobox', { name: 'Theme' }), {
      target: { value: 'dark' },
    });

    expect(shell(container).dataset.theme).toBe('dark');
    expect(mod.jotaiStore.get(mod.themeAtom)).toBe('dark');
    expect(JSON.parse(localStorage.getItem('ia-jotai-example:theme')!)).toBe('dark');
  });

  test('a Jotai-side write from outside React shows up in the UI', () => {
    const { container } = render(<App />);
    act(() => {
      mod.jotaiStore.set(mod.themeAtom, 'dark');
      mod.jotaiStore.set(mod.languageAtom, 'fr');
    });

    expect(shell(container).dataset.theme).toBe('dark');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'Language' }).value,
    ).toBe('fr');
  });

  test('persisted preferences are read back from localStorage on mount', async () => {
    localStorage.setItem('ia-jotai-example:theme', JSON.stringify('dark'));
    localStorage.setItem('ia-jotai-example:language', JSON.stringify('es'));
    const { container } = render(<App />);

    // atomWithStorage reads storage when the atom mounts, so let effects flush.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(shell(container).dataset.theme).toBe('dark');
    expect(
      screen.getByRole<HTMLSelectElement>('combobox', { name: 'Language' }).value,
    ).toBe('es');
  });
});
