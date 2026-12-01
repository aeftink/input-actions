import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import App from './App';

afterEach(cleanup);

const field = (label: string) => screen.getByLabelText(label);
const type = (label: string, value: string) =>
  fireEvent.input(field(label), { target: { value } });

describe('date form', () => {
  test('a format error appears only after blur and clears on the next keystroke', () => {
    render(<App />);
    const date = field('Date');

    type('Date', '2023');
    expect(screen.queryByText(/Incorrect date format/)).toBeNull();

    fireEvent.blur(date);
    expect(screen.getByText('Incorrect date format — use YYYY-MM-DD')).toBeTruthy();
    expect(date.className).toContain('error');

    type('Date', '2023-01-15');
    expect(screen.queryByText(/Incorrect date format/)).toBeNull();
    expect(date.className).not.toContain('error');

    // Blurring a now-valid value turns validation on without an error.
    fireEvent.blur(date);
    expect(screen.queryByText(/Incorrect date format/)).toBeNull();
  });

  test('an end date before the start date flags the range and keeps submit disabled', () => {
    render(<App />);
    type('Date', '2024-05-01');
    type('From', '2024-06-10');
    type('To', '2024-06-01');

    expect(screen.getByText('End date must be after start date')).toBeTruthy();
    expect(field('From').className).toContain('error');
    expect(field('To').className).toContain('error');
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveProperty('disabled', true);

    type('To', '2024-06-20');
    expect(screen.queryByText('End date must be after start date')).toBeNull();
    expect(screen.getByRole('button', { name: 'Submit' })).toHaveProperty('disabled', false);
  });

  test('submitting a valid form records the submission and resets every field', () => {
    render(<App />);
    const submit = screen.getByRole('button', { name: 'Submit' });
    expect(submit).toHaveProperty('disabled', true);

    type('Date', '2024-05-01');
    type('From', '2024-06-01');
    type('To', '2024-06-20');
    fireEvent.click(submit);

    expect(
      screen.getByText('Submitted: date=2024-05-01, from=2024-06-01, to=2024-06-20'),
    ).toBeTruthy();
    expect(field('Date')).toHaveProperty('value', '');
    expect(field('From')).toHaveProperty('value', '');
    expect(field('To')).toHaveProperty('value', '');
    expect(submit).toHaveProperty('disabled', true);
  });
});
