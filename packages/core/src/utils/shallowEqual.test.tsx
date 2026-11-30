import { act, renderHook } from '@testing-library/react';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { shallowEqual } from '../index.js';
import { StoreProvider, useDispatch, useStore } from '../store/StoreProvider.js';
import { createSimpleStore } from '../store/adapters/SimpleAdapter.js';

const same = { a: 1 };

describe('shallowEqual', () => {
  test.each<[string, unknown, unknown, boolean]>([
    ['same reference', same, same, true],
    ['equal primitives', 1, 1, true],
    ['NaN', NaN, NaN, true],
    ['different primitives', 1, 2, false],
    ['objects with equal entries', { a: 1, b: 'x' }, { a: 1, b: 'x' }, true],
    ['objects, different value', { a: 1 }, { a: 2 }, false],
    ['objects, extra key', { a: 1 }, { a: 1, b: 2 }, false],
    ['objects, same count different keys', { a: 1 }, { b: 1 }, false],
    ['undefined value vs missing key', { a: undefined }, { b: undefined }, false],
    ['nested objects compared by reference', { a: { x: 1 } }, { a: { x: 1 } }, false],
    ['arrays with equal items', [1, 'a'], [1, 'a'], true],
    ['arrays, different length', [1], [1, 2], false],
    ['array vs object', [1], { 0: 1 }, false],
    ['null vs object', null, {}, false],
    ['Date vs plain object', new Date(0), {}, false],
  ])('%s', (_label, a, b, expected) => {
    expect(shallowEqual(a, b)).toBe(expected);
  });
});

test('useStore with shallowEqual skips re-renders for an equal derived object', () => {
  const store = createSimpleStore({ user: { name: 'a', age: 1 }, other: 0 });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <StoreProvider store={store}>{children}</StoreProvider>
  );
  let renders = 0;
  const { result } = renderHook(
    () => {
      renders++;
      return {
        view: useStore((s: any) => ({ name: s.user.name, age: s.user.age }), shallowEqual),
        dispatch: useDispatch(),
      };
    },
    { wrapper },
  );
  const first = result.current.view;
  const before = renders;
  act(() => result.current.dispatch(['action/save', ['other'], 1]));
  expect(renders).toBe(before);
  expect(result.current.view).toBe(first);

  act(() => result.current.dispatch(['action/save', ['user', 'age'], 2]));
  expect(result.current.view).toEqual({ name: 'a', age: 2 });
  expect(renders).toBeGreaterThan(before);
});
