// Non-DOM callbacks (`onSelect('public')`, `onChange(value, meta)`): handlers
// built by useActions / bindings read their call arguments via `event/arg`,
// `event/arg.N`, and factory args — global and local alike.
import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { defineBindings } from './bindings.js';
import { useLocalActions } from './hooks/useLocalActions.js';
import { StoreProvider, useActions, useBoundActions, useStore } from './store/StoreProvider.js';
import { createSimpleStore } from './store/adapters/SimpleAdapter.js';

const bindings = defineBindings({
  'tabs.select': {
    onSelect: [['action/save', ['tab'], 'event/arg']],
  },
  'range.change': {
    onChange: [
      ['action/save', ['min'], 'event/arg.0'],
      ['action/save', ['max'], 'event/arg.1'],
    ],
  },
  'option.pick': {
    // Factory: params first, then the handler's call arguments.
    onPick: (p: { field: string }, option: { value: string; label: string }) => [
      ['action/save', [p.field], option.value],
    ],
  },
  'batched.arg': {
    onSelect: [['action/batch', [['action/save', ['tab'], 'event/arg']]]],
  },
  'dom.input': {
    onChange: [['action/save', ['q'], 'event/target.value']],
  },
  'prevent.with.value': {
    onSelect: [
      ['action/event', 'event/preventDefault'],
      ['action/save', ['tab'], 'event/arg'],
    ],
  },
});

const init = () => ({ tab: '', min: 0, max: 0, color: '', q: '' });

type Api = {
  state: () => ReturnType<typeof init>;
  bound: (id: string, params?: unknown) => Record<string, (...a: any[]) => void>;
  inline: (a: any) => (...args: any[]) => void;
};

const apis: Array<[string, () => Api]> = [
  [
    'global',
    () => {
      const store = createSimpleStore(init());
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <StoreProvider store={store} bindings={bindings}>{children}</StoreProvider>
      );
      const { result } = renderHook(
        () => ({
          state: useStore<ReturnType<typeof init>>(),
          actions: useActions(),
          tabs: useBoundActions('tabs.select'),
          range: useBoundActions('range.change'),
          pick: useBoundActions('option.pick', { field: 'color' }),
          batched: useBoundActions('batched.arg'),
          dom: useBoundActions('dom.input'),
          prevent: useBoundActions('prevent.with.value'),
        }),
        { wrapper },
      );
      const byId: Record<string, keyof typeof result.current> = {
        'tabs.select': 'tabs',
        'range.change': 'range',
        'option.pick': 'pick',
        'batched.arg': 'batched',
        'dom.input': 'dom',
        'prevent.with.value': 'prevent',
      };
      return {
        state: () => result.current.state,
        bound: (id) => result.current[byId[id]] as any,
        inline: (a) => result.current.actions(a),
      };
    },
  ],
  [
    'local',
    () => {
      const { result } = renderHook(() => useLocalActions(init(), {}, [], bindings));
      return {
        state: () => result.current.state,
        bound: (id, params) => (result.current.getBoundActions as any)(id, params),
        inline: (a) => result.current.actions(a),
      };
    },
  ],
];

describe.each(apis)('%s — handler call arguments', (_n, mount) => {
  test('event/arg reads a plain-value callback argument', () => {
    const h = mount();
    act(() => h.bound('tabs.select').onSelect('public'));
    expect(h.state().tab).toBe('public');
  });

  test('event/arg.N reads later arguments', () => {
    const h = mount();
    act(() => h.bound('range.change').onChange(3, 9));
    expect(h.state()).toMatchObject({ min: 3, max: 9 });
  });

  test('factories receive call arguments after params', () => {
    const h = mount();
    act(() => h.bound('option.pick', { field: 'color' }).onPick({ value: 'red', label: 'Red' }));
    expect(h.state().color).toBe('red');
  });

  test('event/arg resolves inside batch members', () => {
    const h = mount();
    act(() => h.bound('batched.arg').onSelect('contacts'));
    expect(h.state().tab).toBe('contacts');
  });

  test('inline useActions handlers read event/arg too', () => {
    const h = mount();
    act(() => h.inline(['action/save', ['tab'], 'event/arg'])('personal'));
    expect(h.state().tab).toBe('personal');
  });

  test('DOM events still work: event/arg is the event, event/target.* reads it', () => {
    const h = mount();
    const ev = { target: { value: 'typed' } } as unknown as React.SyntheticEvent;
    act(() => h.bound('dom.input').onChange(ev));
    expect(h.state().q).toBe('typed');
    let seen: unknown;
    act(() => h.inline(['action/save', ['tab'], 'event/arg'])(ev));
    seen = h.state().tab;
    expect(seen).toBe(ev);
  });

  test('a DOM placeholder with a plain-value argument resolves to undefined, no throw', () => {
    const h = mount();
    act(() => h.bound('dom.input').onChange('not-an-event'));
    expect(h.state().q).toBeUndefined();
  });

  test('event/preventDefault with a plain-value argument does not throw', () => {
    const h = mount();
    expect(() => act(() => h.bound('prevent.with.value').onSelect('x'))).not.toThrow();
    expect(h.state().tab).toBe('x');
  });

  test('no arguments: event/arg is undefined', () => {
    const h = mount();
    act(() => h.inline(['action/save', ['tab'], 'event/arg'])());
    expect(h.state().tab).toBeUndefined();
  });
});

test('a real preventDefault still runs when the first argument is an event', () => {
  const store = createSimpleStore(init());
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider store={store} bindings={bindings}>{children}</StoreProvider>
  );
  const { result } = renderHook(() => useBoundActions('prevent.with.value'), { wrapper });
  const preventDefault = vi.fn();
  act(() => result.current.onSelect({ preventDefault } as unknown as React.SyntheticEvent));
  expect(preventDefault).toHaveBeenCalledTimes(1);
});
