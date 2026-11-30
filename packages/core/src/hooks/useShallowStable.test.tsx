import { renderHook } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { useShallowStable } from './useShallowStable.js';

describe('useShallowStable', () => {
  test('keeps the first value while later ones are shallow-equal', () => {
    const first = { id: 1, tags: ['a'] };
    const { result, rerender } = renderHook(({ v }) => useShallowStable(v), {
      initialProps: { v: first },
    });
    rerender({ v: { id: 1, tags: first.tags } });
    expect(result.current).toBe(first);
  });

  test('takes the new value when it differs', () => {
    const { result, rerender } = renderHook(({ v }) => useShallowStable(v), {
      initialProps: { v: { id: 1 } as object },
    });
    const next = { id: 2 };
    rerender({ v: next });
    expect(result.current).toBe(next);
    // Then holds the new one.
    rerender({ v: { id: 2 } });
    expect(result.current).toBe(next);
  });

  test('a fresh nested object is a change (one level deep)', () => {
    const { result, rerender } = renderHook(({ v }) => useShallowStable(v), {
      initialProps: { v: { tags: ['a'] } },
    });
    const next = { tags: ['a'] };
    rerender({ v: next });
    expect(result.current).toBe(next);
  });

  test('arrays compare by member', () => {
    const a = {};
    const first = [a];
    const { result, rerender } = renderHook(({ v }) => useShallowStable(v), {
      initialProps: { v: first },
    });
    rerender({ v: [a] });
    expect(result.current).toBe(first);
    rerender({ v: [a, a] });
    expect(result.current).toEqual([a, a]);
  });

  test('primitives and undefined', () => {
    const { result, rerender } = renderHook(({ v }) => useShallowStable(v), {
      initialProps: { v: undefined as number | undefined },
    });
    expect(result.current).toBeUndefined();
    rerender({ v: 3 });
    expect(result.current).toBe(3);
  });
});
