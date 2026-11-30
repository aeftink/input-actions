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

  it('is exported, and the old dist/clock path still resolves', () => {
    expect(pkg.exports['./testing'].default).toBe('./dist/testing.js');
    // Deprecated: family connector imports this path. Remove before 0.1.0.
    expect(pkg.exports['./dist/clock'].default).toBe('./dist/clock.js');
  });
});
