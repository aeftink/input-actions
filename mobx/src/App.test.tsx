import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { autorun, runInAction } from 'mobx';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppState } from './store';

// store.ts creates a module-level store and its title autorun, so each test
// loads a fresh module graph to start from empty state.
let store: typeof import('./store').store;
let App: typeof import('./App').default;

beforeEach(async () => {
  vi.resetModules();
  store = (await import('./store')).store;
  App = (await import('./App')).default;
});
afterEach(() => cleanup());

const addTodo = (text: string) => {
  fireEvent.change(screen.getByPlaceholderText('Add a todo…'), { target: { value: text } });
  fireEvent.click(screen.getByRole('button', { name: 'Add' }));
};

const logEntries = () =>
  screen.queryAllByRole('listitem').filter((li) => li.closest('.debug-log'));

describe('mobx example', () => {
  test('adding a todo clears the draft and shows it in the list', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'Add' })).toHaveProperty('disabled', true);

    addTodo('Buy milk');
    expect(screen.getByText('Buy milk')).toBeTruthy();
    expect(screen.getByPlaceholderText<HTMLInputElement>('Add a todo…').value).toBe('');
    expect(store.getState().todos).toMatchObject([{ text: 'Buy milk', done: false }]);
  });

  test('the module-level autorun keeps document.title in sync with the active count', () => {
    render(<App />);
    expect(document.title).toBe('Todos');

    addTodo('One');
    addTodo('Two');
    expect(document.title).toBe('(2) Todos');

    fireEvent.click(screen.getByRole('checkbox', { name: 'One' }));
    expect(document.title).toBe('(1) Todos');

    fireEvent.click(screen.getByRole('button', { name: 'Remove Two' }));
    expect(document.title).toBe('Todos');
  });

  test('the DebugLog reaction logs each todos change, and only todos changes', () => {
    render(<App />);
    expect(screen.getByText('No state changes yet.')).toBeTruthy();

    // Typing a draft changes the box but not `todos`, so the reaction stays quiet.
    fireEvent.change(screen.getByPlaceholderText('Add a todo…'), { target: { value: 'x' } });
    expect(screen.getByText('No state changes yet.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'x' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove x' }));

    const entries = logEntries().map((li) => li.textContent);
    expect(entries).toHaveLength(3);
    expect(entries[0]).toMatch(/ \+ \(1 total\)$/);
    expect(entries[1]).toMatch(/ ~ \(1 total\)$/);
    expect(entries[2]).toMatch(/ - \(0 total\)$/);
  });

  test('an autorun outside React sees dispatched actions on the same box', () => {
    render(<App />);
    const seen: number[] = [];
    const dispose = autorun(() => {
      seen.push((store.getBox().get() as AppState).todos.length);
    });

    addTodo('Observed');
    dispose();
    // Runs once at setup, then on every box change (typing the draft too).
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBe(1);
  });

  test('a MobX-side write to the box shows up in the UI, title and log', () => {
    render(<App />);
    act(() => {
      runInAction(() => {
        const state = store.getBox().get() as AppState;
        store.getBox().set({
          ...state,
          todos: [{ id: 'ext', text: 'From MobX', done: false }],
        });
      });
    });

    expect(screen.getByText('From MobX')).toBeTruthy();
    expect(document.title).toBe('(1) Todos');
    expect(logEntries()).toHaveLength(1);
  });
});
