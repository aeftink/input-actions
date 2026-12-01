import { describe, expect, it } from 'vitest';
import * as testing from './testing.js';
import pkg from '../package.json' with { type: 'json' };

describe('@input-actions/timers/testing', () => {
  it('drives the shared clock', () => {
    testing.__resetForTest();
    const seen: number[] = [];
    const off = testing.subscribe(() => seen.push(testing.getSnapshot()));
    testing.__advanceForTest(1_000);
    off();
    expect(seen).toEqual([1_000]);
    testing.__resetForTest();
  });

  it('is exported, and internal dist files are not', () => {
    expect(pkg.exports['./testing'].default).toBe('./dist/testing.js');
    expect(Object.keys(pkg.exports)).not.toContain('./dist/clock');
  });
});
