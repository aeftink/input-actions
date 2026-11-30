import { describe, expect, test } from 'vitest';
import type { Action } from '../types.js';
import { applyAction } from './applyAction.js';

const init = { user: { name: 'a', age: 1 }, list: ['x', 'y'], n: 0, flag: false };
const apply = (a: Action, s = init) => applyAction(s, a, init);

describe('applyAction — writes that change nothing return the same state', () => {
  test.each<[string, Action]>([
    ['save same primitive', ['action/save', ['user', 'name'], 'a']],
    ['save same reference', ['action/save', ['list'], init.list]],
    ['merge matching keys', ['action/merge', ['user'], { name: 'a' }]],
    ['merge empty object', ['action/merge', ['user'], {}]],
    ['remove absent item', ['action/remove', ['list'], 'zzz']],
    ['delete absent key', ['action/delete', ['user', 'nope']]],
    ['delete absent index', ['action/delete', ['list', '9']]],
    ['increment by 0', ['action/increment', ['n'], 0]],
    ['reset unchanged path', ['action/reset', ['user', 'name']]],
    ['batch of no-ops', ['action/batch', [
      ['action/save', ['n'], 0],
      ['action/merge', ['user'], { age: 1 }],
    ]]],
  ])('%s', (_label, action) => {
    expect(apply(action)).toBe(init);
  });
});

describe('applyAction — real changes still produce new state', () => {
  test.each<[string, Action, (s: typeof init) => unknown, unknown]>([
    ['save', ['action/save', ['user', 'name'], 'b'], (s) => s.user.name, 'b'],
    ['merge with one changed key', ['action/merge', ['user'], { name: 'a', age: 2 }], (s) => s.user, { name: 'a', age: 2 }],
    ['merge adds a key', ['action/merge', ['user'], { extra: 1 }], (s) => (s.user as any).extra, 1],
    ['merge into a missing path', ['action/merge', ['fresh'], { a: 1 }], (s) => (s as any).fresh, { a: 1 }],
    ['remove present item', ['action/remove', ['list'], 'x'], (s) => s.list, ['y']],
    ['delete present key', ['action/delete', ['user', 'age']], (s) => 'age' in s.user, false],
    ['toggle', ['action/toggle', ['flag']], (s) => s.flag, true],
    ['batch with one real change', ['action/batch', [
      ['action/save', ['n'], 0],
      ['action/save', ['n'], 5],
    ]], (s) => s.n, 5],
  ])('%s', (_label, action, pick, expected) => {
    const next = apply(action);
    expect(next).not.toBe(init);
    expect(pick(next)).toEqual(expected);
  });

  test('untouched siblings keep their reference', () => {
    const next = apply(['action/save', ['n'], 1]);
    expect(next.user).toBe(init.user);
    expect(next.list).toBe(init.list);
  });
});
