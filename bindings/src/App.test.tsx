import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// App creates its store at module scope, so each test imports a fresh copy.
async function renderApp() {
  vi.resetModules();
  const { default: App } = await import('./App');
  render(<App />);
  return {
    inline: within(screen.getByRole('heading', { name: /Inline/ }).closest('section')!),
    bound: within(screen.getByRole('heading', { name: /^Bindings/ }).closest('section')!),
  };
}

type Column = Awaited<ReturnType<typeof renderApp>>['inline'];

// Todo ids are Date.now(); step the fake clock so each add gets its own id.
function addTodo(column: Column, text: string) {
  fireEvent.change(column.getByPlaceholderText('Add a todo...'), { target: { value: text } });
  fireEvent.click(column.getByRole('button', { name: 'Add' }));
  act(() => {
    vi.advanceTimersByTime(1);
  });
}

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-01-01T00:00:00Z') }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('bindings example', () => {
  test('the draft is shared: typing in one composer shows in both, and Add stays disabled while empty', async () => {
    const { inline, bound } = await renderApp();
    expect(inline.getByRole('button', { name: 'Add' })).toHaveProperty('disabled', true);
    expect(bound.getByRole('button', { name: 'Add' })).toHaveProperty('disabled', true);

    fireEvent.change(bound.getByPlaceholderText('Add a todo...'), { target: { value: 'via bindings' } });
    expect(inline.getByPlaceholderText('Add a todo...')).toHaveProperty('value', 'via bindings');
    expect(inline.getByRole('button', { name: 'Add' })).toHaveProperty('disabled', false);
  });

  test('todos added from either column appear in both and clear the draft', async () => {
    const { inline, bound } = await renderApp();
    addTodo(inline, 'inline todo');
    addTodo(bound, 'bound todo');

    for (const column of [inline, bound]) {
      expect(column.getByText('inline todo')).toBeTruthy();
      expect(column.getByText('bound todo')).toBeTruthy();
      expect(column.getByPlaceholderText('Add a todo...')).toHaveProperty('value', '');
    }
  });

  test('toggling and deleting on one side is reflected on the other', async () => {
    const { inline, bound } = await renderApp();
    addTodo(inline, 'write tests');

    // Toggle through the bindings column, observe in the inline column.
    fireEvent.click(bound.getByRole('checkbox'));
    expect(inline.getByRole('checkbox')).toHaveProperty('checked', true);

    // Toggle back inline, observe in the bindings column.
    fireEvent.click(inline.getByRole('checkbox'));
    expect(bound.getByRole('checkbox')).toHaveProperty('checked', false);

    fireEvent.click(bound.getByRole('button', { name: 'Delete todo' }));
    expect(inline.queryByText('write tests')).toBeNull();
    expect(bound.queryByText('write tests')).toBeNull();
  });

  test('machine-rooted wizard controls change with the mode', async () => {
    await renderApp();
    const button = (name: string) => screen.queryByRole('button', { name });

    // editing: Review + Cancel
    expect(button('Review')).toBeTruthy();
    expect(button('Cancel')).toBeTruthy();
    expect(button('Back')).toBeNull();

    fireEvent.click(button('Review')!);
    expect(screen.getByText('reviewing')).toBeTruthy();
    expect(button('Submit')).toBeTruthy();
    expect(button('Back')).toBeTruthy();
    expect(button('Cancel')).toBeNull();

    fireEvent.click(button('Back')!);
    expect(screen.getByText('editing')).toBeTruthy();

    fireEvent.click(button('Review')!);
    fireEvent.click(button('Submit')!);
    expect(screen.getByText('submitted')).toBeTruthy();
    expect(button('Start over')).toBeTruthy();
    expect(button('Submit')).toBeNull();
    expect(button('Back')).toBeNull();
  });

  test('Start over resets the whole store, including todos', async () => {
    const { inline } = await renderApp();
    addTodo(inline, 'temporary');
    fireEvent.click(screen.getByRole('button', { name: 'Review' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Start over' }));

    expect(screen.getByText('editing')).toBeTruthy();
    expect(screen.queryByText('temporary')).toBeNull();
  });
});
