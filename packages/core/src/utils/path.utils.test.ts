import { describe, expect, test } from 'vitest';
import { deleteAtPath, setValueAtPath } from './path.utils.js';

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

describe('no-op writes keep the reference', () => {
  const state = { user: { name: 'a', tags: ['x'] }, n: 0, u: undefined as unknown };

  test('setValueAtPath with the current value returns the same object', () => {
    expect(setValueAtPath(state, ['user', 'name'], 'a')).toBe(state);
    expect(setValueAtPath(state, ['n'], 0)).toBe(state);
    expect(setValueAtPath(state, ['user', 'tags'], state.user.tags)).toBe(state);
    expect(setValueAtPath(state, ['user', 'tags', '0'], 'x')).toBe(state);
  });

  test('undefined counts as a value only when the key exists', () => {
    expect(setValueAtPath(state, ['u'], undefined)).toBe(state);
    const added = setValueAtPath(state, ['missing'], undefined);
    expect(added).not.toBe(state);
    expect('missing' in added).toBe(true);
  });

  test('NaN and -0 follow Object.is', () => {
    const s = { v: NaN, z: 0 };
    expect(setValueAtPath(s, ['v'], NaN)).toBe(s);
    expect(setValueAtPath(s, ['z'], -0)).not.toBe(s);
  });

  test('a changed value still clones only the written path', () => {
    const next = setValueAtPath(state, ['user', 'name'], 'b');
    expect(next).not.toBe(state);
    expect(next.user).not.toBe(state.user);
    expect(next.user.tags).toBe(state.user.tags);
  });

  test('deleteAtPath on an absent key or index returns the same object', () => {
    expect(deleteAtPath(state, ['nope'])).toBe(state);
    expect(deleteAtPath(state, ['user', 'nope'])).toBe(state);
    expect(deleteAtPath(state, ['user', 'tags', '5'])).toBe(state);
    expect(deleteAtPath(state, ['x', 'y'])).toBe(state);
  });

  test('deleteAtPath on a present key still deletes', () => {
    const next = deleteAtPath(state, ['user', 'tags', '0']);
    expect(next.user.tags).toEqual([]);
    expect(state.user.tags).toEqual(['x']);
  });
});
