import { describe, expect, test } from 'vitest';
import { deleteAtPath, setValueAtPath } from './path.utils';

describe('setValueAtPath', () => {
  test('sets a top-level key', () => {
    expect(setValueAtPath({ a: 1 }, ['a'], 2)).toEqual({ a: 2 });
  });

  test('sets a nested key, creating intermediate objects', () => {
    expect(setValueAtPath({}, ['a', 'b', 'c'], 1)).toEqual({
      a: { b: { c: 1 } },
    });
  });

  test('preserves array-ness when traversing through an array index', () => {
    const state = {
      cart: { lines: [{ id: 'a', qty: 1 }, { id: 'b', qty: 2 }] },
    };
    const next = setValueAtPath(state, ['cart', 'lines', '0', 'qty'], 99);
    expect(Array.isArray(next.cart.lines)).toBe(true);
    expect(next.cart.lines).toHaveLength(2);
    expect(next.cart.lines[0]).toEqual({ id: 'a', qty: 99 });
    // Sibling untouched.
    expect(next.cart.lines[1]).toEqual({ id: 'b', qty: 2 });
  });

  test('auto-creates an array when the next path segment is numeric', () => {
    const next = setValueAtPath({}, ['items', '0', 'qty'], 1);
    expect(Array.isArray((next as any).items)).toBe(true);
    expect((next as any).items[0]).toEqual({ qty: 1 });
  });

  test('does not mutate the original object', () => {
    const original = { cart: { lines: [{ qty: 1 }] } };
    const next = setValueAtPath(original, ['cart', 'lines', '0', 'qty'], 99);
    expect(original.cart.lines[0].qty).toBe(1);
    expect(next.cart.lines[0].qty).toBe(99);
    expect(next).not.toBe(original);
    expect(next.cart).not.toBe(original.cart);
    expect(next.cart.lines).not.toBe(original.cart.lines);
  });
});

describe('deleteAtPath', () => {
  test('removes a top-level key', () => {
    expect(deleteAtPath({ a: 1, b: 2 }, ['a'])).toEqual({ b: 2 });
  });

  test('removes a nested key', () => {
    expect(deleteAtPath({ a: { b: 1, c: 2 } }, ['a', 'b'])).toEqual({
      a: { c: 2 },
    });
  });

  test('splices an array index, preserving array-ness and reindexing', () => {
    const state = {
      lines: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
    };
    const next = deleteAtPath(state, ['lines', '1']);
    expect(Array.isArray(next.lines)).toBe(true);
    expect(next.lines).toHaveLength(2);
    expect(next.lines.map((l: any) => l.id)).toEqual(['a', 'c']);
  });

  test('no-op for missing intermediate path', () => {
    const original = { a: 1 };
    expect(deleteAtPath(original, ['x', 'y'])).toEqual(original);
  });
});
