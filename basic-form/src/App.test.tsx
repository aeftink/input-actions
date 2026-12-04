import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import App from './App';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const type = (placeholder: string, value: string) =>
  fireEvent.input(screen.getByPlaceholderText(placeholder), { target: { value } });

describe('basic form', () => {
  test('submit is enabled once the form is valid, and submitting shows the result', async () => {
    render(<App />);
    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(submit).toHaveProperty('disabled', true);

    type('Enter username', 'ada');
    type('Enter email', 'ada@example.com');
    type('Enter password (min 6 characters)', 'secret1');
    type('Confirm your password', 'secret1');
    expect(submit).toHaveProperty('disabled', false);

    fireEvent.click(submit);
    expect(screen.getByRole('button', { name: 'Submitting...' })).toBeTruthy();

    // submitForm resolves after a simulated 2s request.
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByText(/Form submitted successfully!/)).toBeTruthy();
  });

  test('a rejected submit shows the handler error', async () => {
    render(<App />);
    type('Enter username', 'error');
    type('Enter email', 'ada@example.com');
    type('Enter password (min 6 characters)', 'secret1');
    type('Confirm your password', 'secret1');
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000);
    });
    expect(screen.getByText('Error: Username "error" is not allowed')).toBeTruthy();
  });

  test('mismatched passwords are flagged', () => {
    render(<App />);
    type('Enter password (min 6 characters)', 'secret1');
    type('Confirm your password', 'secret2');
    expect(screen.getByText('Passwords do not match')).toBeTruthy();
  });

  test('counter and tag demos update state', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: '+5' }));
    fireEvent.click(screen.getByRole('button', { name: '-1' }));
    expect(screen.getByText('Click count: 4')).toBeTruthy();

    type('Enter a tag', 'react');
    fireEvent.click(screen.getByRole('button', { name: 'Add Tag' }));
    expect(screen.getByText('react')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '×' }));
    expect(screen.queryByText('react')).toBeNull();
  });
});
