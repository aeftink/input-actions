import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useLocalActions } from './hooks/useLocalActions.js';
import {
  StoreProvider,
  useActions,
  useStore,
} from './store/StoreProvider.js';
import { createSimpleStore } from './store/adapters/SimpleAdapter.js';

function wrap(store: ReturnType<typeof createSimpleStore>) {
  return ({ children }: { children: React.ReactNode }) => (
    <StoreProvider store={store}>{children}</StoreProvider>
  );
}

describe('useActions — global (StoreProvider)', () => {
  test('single action: argument is the tuple', () => {
    const store = createSimpleStore({ count: 0 });
    const { result } = renderHook(
      () => ({
        actions: useActions(),
        state: useStore<{ count: number }>(),
      }),
      { wrapper: wrap(store) },
    );

    const handler = result.current.actions(['action/increment', ['count']]);
    act(() => {
      handler();
    });
    expect(result.current.state.count).toBe(1);
  });

  test('multiple actions: argument is an array of tuples', () => {
    const store = createSimpleStore({ count: 0, log: 0 });
    const { result } = renderHook(
      () => ({
        actions: useActions(),
        state: useStore<{ count: number; log: number }>(),
      }),
      { wrapper: wrap(store) },
    );

    const handler = result.current.actions([
      ['action/increment', ['count']],
      ['action/increment', ['log'], 10],
    ]);
    act(() => {
      handler();
    });
    expect(result.current.state.count).toBe(1);
    expect(result.current.state.log).toBe(10);
  });

  test('event placeholders resolve from the dispatched event', () => {
    const store = createSimpleStore({ name: '' });
    const { result } = renderHook(
      () => ({
        actions: useActions(),
        state: useStore<{ name: string }>(),
      }),
      { wrapper: wrap(store) },
    );

    const handler = result.current.actions([
      'action/save',
      ['name'],
      'event/target.value',
    ]);
    act(() => {
      handler({
        target: { value: 'Alex' },
      } as unknown as React.SyntheticEvent);
    });
    expect(result.current.state.name).toBe('Alex');
  });

  test('discriminator: a single tuple is not misread as a list', () => {
    // Action's first element is a string; the runtime check
    // `Array.isArray(input[0])` is the discriminator. Verify both shapes
    // produce identical effects on state.
    const store = createSimpleStore({ a: 0 });
    const { result } = renderHook(
      () => ({
        actions: useActions(),
        state: useStore<{ a: number }>(),
      }),
      { wrapper: wrap(store) },
    );

    // Single-tuple form
    act(() => {
      result.current.actions(['action/increment', ['a']])();
    });
    expect(result.current.state.a).toBe(1);

    // List-form with the same one action
    act(() => {
      result.current.actions([['action/increment', ['a']]])();
    });
    expect(result.current.state.a).toBe(2);
  });
});

describe('actions — local (useLocalActions)', () => {
  test('parity with global: single + list forms', () => {
    const { result } = renderHook(() =>
      useLocalActions({ count: 0, name: '' }),
    );

    // Single tuple
    act(() => {
      result.current.actions(['action/increment', ['count']])();
    });
    expect(result.current.state.count).toBe(1);

    // List with event placeholder + extra action
    act(() => {
      result.current.actions([
        ['action/save', ['name'], 'event/target.value'],
        ['action/increment', ['count']],
      ])({
        target: { value: 'Bob' },
      } as unknown as React.SyntheticEvent);
    });
    expect(result.current.state.name).toBe('Bob');
    expect(result.current.state.count).toBe(2);
  });
});

describe('event placeholders inside action/batch', () => {
  const ev = (value: string) =>
    ({ target: { value }, preventDefault: () => {} }) as unknown as React.SyntheticEvent;

  test('global: batch members resolve against the event', () => {
    const store = createSimpleStore({ q: '', n: 0 });
    const { result } = renderHook(
      () => ({ actions: useActions(), state: useStore<{ q: string; n: number }>() }),
      { wrapper: wrap(store) },
    );
    act(() => {
      result.current.actions([
        'action/batch',
        [['action/save', ['q'], 'event/target.value'], ['action/increment', ['n']]],
      ])(ev('typed'));
    });
    expect(result.current.state).toEqual({ q: 'typed', n: 1 });
  });

  test('local: batch members resolve against the event', () => {
    const { result } = renderHook(() => useLocalActions({ q: '', n: 0 }));
    act(() => {
      result.current.actions([
        'action/batch',
        [['action/save', ['q'], 'event/target.value'], ['action/increment', ['n']]],
      ])(ev('typed'));
    });
    expect(result.current.state).toEqual({ q: 'typed', n: 1 });
  });

  test('machine member inside a resolved batch still transitions', () => {
    const { result } = renderHook(() =>
      useLocalActions({ q: '', m: { mode: 'a' } }, undefined, [
        {
          name: 'm',
          initialState: 'a',
          states: { a: { allowedTransitions: ['b'] }, b: { allowedTransitions: [] } },
        },
      ]),
    );
    act(() => {
      result.current.actions([
        'action/batch',
        [['action/save', ['q'], 'event/target.value'], ['machine/transition', 'm', 'b']],
      ])(ev('go'));
    });
    expect(result.current.state.q).toBe('go');
    expect(result.current.state.m.mode).toBe('b');
  });
});
