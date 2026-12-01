import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// store.ts creates a module-level store whose History stacks would leak
// between tests, so each test loads a fresh module graph.
let store: typeof import('./store').store;
let App: typeof import('./App').default;

beforeEach(async () => {
  vi.resetModules();
  store = (await import('./store')).store;
  App = (await import('./App')).default;
});
afterEach(() => cleanup());

const draftInput = () => screen.getByPlaceholderText<HTMLInputElement>('Add a todo…');
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });

const addTodo = (text: string) => {
  fireEvent.change(draftInput(), { target: { value: text } });
  fireEvent.click(button('Add'));
};

describe('thi.ng example', () => {
  test('undo and redo are disabled until there is history to walk', () => {
    render(<App />);
    expect(button('← Undo').disabled).toBe(true);
    expect(button('Redo →').disabled).toBe(true);

    fireEvent.change(draftInput(), { target: { value: 'a' } });
    expect(button('← Undo').disabled).toBe(false);
    expect(button('Redo →').disabled).toBe(true);

    fireEvent.click(button('← Undo'));
    expect(draftInput().value).toBe('');
    expect(button('← Undo').disabled).toBe(true);
    expect(button('Redo →').disabled).toBe(false);
  });

  test('a batched add is a single undo step that restores the draft', () => {
    render(<App />);
    addTodo('Buy milk');
    expect(screen.getByText('Buy milk')).toBeTruthy();
    expect(draftInput().value).toBe('');

    // One undo rolls back both the push and the draft clear.
    fireEvent.click(button('← Undo'));
    expect(screen.queryByText('Buy milk')).toBeNull();
    expect(draftInput().value).toBe('Buy milk');

    fireEvent.click(button('Redo →'));
    expect(screen.getByText('Buy milk')).toBeTruthy();
    expect(draftInput().value).toBe('');
  });

  test('toggle and remove are undoable steps', () => {
    render(<App />);
    addTodo('Walk dog');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Walk dog' }));
    expect(store.getState().todos[0].done).toBe(true);
    fireEvent.click(button('Remove Walk dog'));
    expect(screen.queryByText('Walk dog')).toBeNull();

    fireEvent.click(button('← Undo'));
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Walk dog' }).checked).toBe(true);
    fireEvent.click(button('← Undo'));
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Walk dog' }).checked).toBe(false);
  });

  test('undo/redo called on the adapter outside React update the UI', () => {
    render(<App />);
    addTodo('First');
    addTodo('Second');

    act(() => {
      store.undo();
    });
    expect(screen.queryByText('Second')).toBeNull();
    expect(draftInput().value).toBe('Second');
    expect(store.canRedo()).toBe(true);

    act(() => {
      store.redo();
    });
    expect(screen.getByText('Second')).toBeTruthy();
    expect(store.getState().todos.map((t) => t.text)).toEqual(['First', 'Second']);
  });

  test('clear history empties the stacks without changing state', () => {
    render(<App />);
    addTodo('Keep me');
    fireEvent.click(button('Clear history'));

    expect(store.canUndo()).toBe(false);
    expect(store.canRedo()).toBe(false);
    expect(screen.getByText('Keep me')).toBeTruthy();
    // The buttons only refresh on the next store change: clearHistory() does
    // not notify subscribers, so HistoryBar re-renders when state next moves.
    fireEvent.change(draftInput(), { target: { value: 'x' } });
    fireEvent.click(button('← Undo'));
    expect(button('← Undo').disabled).toBe(true);
    expect(screen.getByText('Keep me')).toBeTruthy();
  });
});
