import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { defineBindings } from './bindings';
import { useLocalActions } from './hooks/useLocalActions';
import {
  StoreProvider,
  useBoundActions,
  useDispatch,
  useStore,
} from './store/StoreProvider';
import { createSimpleStore } from './store/adapters/SimpleAdapter';
import type { BindingsRecord } from './types';

afterEach(() => {
  vi.restoreAllMocks();
});

function wrap(
  store: ReturnType<typeof createSimpleStore>,
  bindings: BindingsRecord,
) {
  return ({ children }: { children: React.ReactNode }) => (
    <StoreProvider store={store} bindings={bindings}>
      {children}
    </StoreProvider>
  );
}

describe('defineBindings — type inference helper', () => {
  test('returns the input unchanged', () => {
    const b = defineBindings({
      'profile.submit': { onClick: [['action/reset']] },
    });
    expect(b['profile.submit'].onClick).toEqual([['action/reset']]);
  });
});

describe('useBoundActions — global (StoreProvider)', () => {
  test('static binding dispatches the configured actions on event', () => {
    const store = createSimpleStore({ count: 0 });
    const bindings = defineBindings({
      counter: {
        onClick: [['action/increment', ['count']]],
      },
    });

    const { result } = renderHook(
      () => ({
        handlers: useBoundActions('counter'),
        state: useStore<{ count: number }>(),
      }),
      { wrapper: wrap(store, bindings) },
    );

    act(() => {
      result.current.handlers.onClick?.();
    });
    expect(result.current.state.count).toBe(1);
  });

  test('parameterised factory receives params and dispatches per-instance actions', () => {
    const store = createSimpleStore({
      todos: { a: { done: false }, b: { done: false } },
    });
    const bindings = defineBindings({
      'todo-item': {
        onToggle: (p: { id: string }) => [['action/toggle', ['todos', p.id, 'done']]],
      },
    });

    const { result } = renderHook(
      () => ({
        a: useBoundActions('todo-item', { id: 'a' }),
        b: useBoundActions('todo-item', { id: 'b' }),
        state: useStore<{ todos: Record<string, { done: boolean }> }>(),
      }),
      { wrapper: wrap(store, bindings) },
    );

    act(() => {
      result.current.a.onToggle?.();
    });
    expect(result.current.state.todos.a.done).toBe(true);
    expect(result.current.state.todos.b.done).toBe(false);

    act(() => {
      result.current.b.onToggle?.();
    });
    expect(result.current.state.todos.b.done).toBe(true);
  });

  test('returns handlers only for the events the binding defines', () => {
    const store = createSimpleStore({ count: 0 });
    const bindings = defineBindings({
      counter: {
        onClick: [['action/increment', ['count']]],
        onDoubleClick: [['action/increment', ['count'], 10]],
      },
    });
    const { result } = renderHook(() => useBoundActions('counter'), {
      wrapper: wrap(store, bindings),
    });

    expect(Object.keys(result.current).sort()).toEqual([
      'onClick',
      'onDoubleClick',
    ]);
    // No phantom keys.
    expect((result.current as any).onChange).toBeUndefined();
  });

  test('missing id warns and returns an empty object (no crash on spread)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createSimpleStore({ count: 0 });
    const { result } = renderHook(() => useBoundActions('does-not-exist'), {
      wrapper: wrap(store, {}),
    });
    expect(result.current).toEqual({});
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('does-not-exist'),
    );
  });

  test('coexists with inline dispatch in the same component', () => {
    const store = createSimpleStore({ count: 0, manual: 0 });
    const bindings = defineBindings({
      counter: { onClick: [['action/increment', ['count']]] },
    });

    const { result } = renderHook(
      () => ({
        handlers: useBoundActions('counter'),
        dispatch: useDispatch(),
        state: useStore<{ count: number; manual: number }>(),
      }),
      { wrapper: wrap(store, bindings) },
    );

    act(() => {
      result.current.handlers.onClick?.();
      result.current.dispatch(['action/save', ['manual'], 42]);
    });
    expect(result.current.state.count).toBe(1);
    expect(result.current.state.manual).toBe(42);
  });

  test('event placeholders resolve from the event passed to the handler', () => {
    const store = createSimpleStore({ name: '' });
    const bindings = defineBindings({
      'profile.name': {
        onChange: [['action/save', ['name'], 'event/target.value']],
      },
    });
    const { result } = renderHook(
      () => ({
        handlers: useBoundActions('profile.name'),
        state: useStore<{ name: string }>(),
      }),
      { wrapper: wrap(store, bindings) },
    );

    act(() => {
      result.current.handlers.onChange?.({
        target: { value: 'Alex' },
      } as unknown as React.SyntheticEvent);
    });
    expect(result.current.state.name).toBe('Alex');
  });
});

describe('useLocalActions — getBoundActions', () => {
  test('parity with global: static + parameterised bindings work the same', () => {
    const bindings = defineBindings({
      counter: { onClick: [['action/increment', ['count']]] },
      'todo-item': {
        onToggle: (p: { id: string }) => [
          ['action/toggle', ['todos', p.id, 'done']],
        ],
      },
    });

    const { result } = renderHook(() =>
      useLocalActions(
        { count: 0, todos: { x: { done: false } } as Record<string, { done: boolean }> },
        {},
        [],
        bindings,
      ),
    );

    act(() => {
      result.current.getBoundActions('counter').onClick?.();
      result.current.getBoundActions('todo-item', { id: 'x' }).onToggle?.();
    });
    expect(result.current.state.count).toBe(1);
    expect(result.current.state.todos.x.done).toBe(true);
  });

  test('missing id warns and returns an empty object', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() =>
      useLocalActions({ count: 0 }, {}, [], {}),
    );
    expect(result.current.getBoundActions('nope')).toEqual({});
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('nope'));
  });
});
