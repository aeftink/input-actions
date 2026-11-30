/**
 * Micro-benchmarks for path utilities. The hot operation is `setValueAtPath`
 * — every sync action goes through it. Cost is dominated by:
 *   1. The number of `cloneNode` calls along the path (one per level).
 *   2. The width of each cloned object (shallow spread cost).
 *   3. The auto-create branch for missing intermediate nodes.
 *
 * `deleteAtPath` is exercised at a lower volume — it's a util, not on the
 * primary dispatch path — but worth a baseline to catch regressions.
 */
import { bench, describe } from 'vitest';
import { deleteAtPath, setValueAtPath } from './path.utils.js';

/* ---------- Helpers ---------- */

function makeStateAtDepth(depth: number): Record<string, any> {
  let obj: any = { value: 0 };
  for (let i = depth; i >= 1; i--) {
    obj = { [`level${i}`]: obj };
  }
  return obj;
}

function makePathAtDepth(depth: number): string[] {
  const path: string[] = [];
  for (let i = 1; i <= depth; i++) path.push(`level${i}`);
  path.push('value');
  return path;
}

/* ---------- Depth-only scaling ---------- */

describe('setValueAtPath · depth', () => {
  const s1 = makeStateAtDepth(1);
  const p1 = makePathAtDepth(1);
  bench('depth 1', () => {
    setValueAtPath(s1, p1, 1);
  });

  const s5 = makeStateAtDepth(5);
  const p5 = makePathAtDepth(5);
  bench('depth 5', () => {
    setValueAtPath(s5, p5, 1);
  });

  const s10 = makeStateAtDepth(10);
  const p10 = makePathAtDepth(10);
  bench('depth 10', () => {
    setValueAtPath(s10, p10, 1);
  });
});

/* ---------- Width at the top level ---------- */

describe('setValueAtPath · top-level width', () => {
  const wide10 = Object.fromEntries(
    Array.from({ length: 10 }, (_, i) => [`k${i}`, i]),
  );
  const wide100 = Object.fromEntries(
    Array.from({ length: 100 }, (_, i) => [`k${i}`, i]),
  );
  const wide1000 = Object.fromEntries(
    Array.from({ length: 1000 }, (_, i) => [`k${i}`, i]),
  );

  bench('width 10, one key write', () => {
    setValueAtPath(wide10, ['k0'], 99);
  });
  bench('width 100, one key write', () => {
    setValueAtPath(wide100, ['k0'], 99);
  });
  bench('width 1000, one key write', () => {
    setValueAtPath(wide1000, ['k0'], 99);
  });
});

/* ---------- Array index preservation ---------- */

describe('setValueAtPath · array indices', () => {
  const arrayState = {
    items: Array.from({ length: 100 }, (_, i) => ({ id: `i${i}`, value: i })),
  };
  bench('descend through array index, write into element', () => {
    setValueAtPath(arrayState, ['items', '50', 'value'], 999);
  });
});

/* ---------- Auto-create branch ---------- */

describe('setValueAtPath · auto-create intermediates', () => {
  const emptyState = {};
  bench('auto-create 3 nested objects', () => {
    setValueAtPath(emptyState, ['a', 'b', 'c'], 1);
  });
  bench('auto-create object containing an array index', () => {
    setValueAtPath(emptyState, ['items', '0', 'value'], 1);
  });
});

/* ---------- deleteAtPath baselines ---------- */

describe('deleteAtPath', () => {
  const wide100 = Object.fromEntries(
    Array.from({ length: 100 }, (_, i) => [`k${i}`, i]),
  );
  bench('delete top-level key from width-100 object', () => {
    deleteAtPath(wide100, ['k50']);
  });

  const arrayState = {
    items: Array.from({ length: 100 }, (_, i) => i),
  };
  bench('splice from array of 100', () => {
    deleteAtPath(arrayState, ['items', '50']);
  });
});
