/**
 * Micro-benchmarks for `applyAction`. Run with `pnpm --filter @input-actions/core bench`.
 *
 * Three state shapes parameterize most action-type benches:
 *   - small:  shallow flat object (typical app start)
 *   - nested: 5-level deep tree (typical form / feature slice)
 *   - wide:   100-key flat object (typical normalized record map)
 *
 * What we care about: the cost should be dominated by the work that
 * varies (path depth, batch size, value size) — not by hidden constants
 * (proxy creation, deep-freeze cascades, etc.).
 */
import { bench, describe } from 'vitest';
import type { Action } from '../types.js';
import { applyAction } from './applyAction.js';

/* ---------- State shape fixtures ---------- */

const smallState = { count: 0, name: '', enabled: false };

const nestedState = {
  level1: {
    level2: {
      level3: {
        level4: {
          level5: { value: 42 },
        },
      },
    },
  },
};

const wideState = Object.fromEntries(
  Array.from({ length: 100 }, (_, i) => [`key${i}`, { value: i }]),
) as Record<string, { value: number }>;

const arrayState = {
  items: Array.from({ length: 100 }, (_, i) => ({ id: `i${i}`, value: i })),
};

/* ---------- action/save across state shapes ---------- */

describe('applyAction · action/save', () => {
  bench('small state, top-level key', () => {
    applyAction(
      smallState,
      ['action/save', ['count'], 1] as Action,
      smallState,
    );
  });

  bench('nested state, 6-level deep path', () => {
    applyAction(
      nestedState,
      [
        'action/save',
        ['level1', 'level2', 'level3', 'level4', 'level5', 'value'],
        99,
      ] as Action,
      nestedState,
    );
  });

  bench('wide state (100 keys), one inner write', () => {
    applyAction(
      wideState,
      ['action/save', ['key50', 'value'], 99] as Action,
      wideState,
    );
  });

  bench('array state, write into element by index path', () => {
    applyAction(
      arrayState,
      ['action/save', ['items', '50', 'value'], 999] as Action,
      arrayState,
    );
  });
});

/* ---------- action/toggle, increment, decrement (simple read+write) ---------- */

describe('applyAction · action/toggle', () => {
  bench('top-level boolean', () => {
    applyAction(
      smallState,
      ['action/toggle', ['enabled']] as Action,
      smallState,
    );
  });
});

describe('applyAction · action/increment', () => {
  bench('top-level number, default amount', () => {
    applyAction(
      smallState,
      ['action/increment', ['count']] as Action,
      smallState,
    );
  });

  bench('top-level number, explicit amount', () => {
    applyAction(
      smallState,
      ['action/increment', ['count'], 5] as Action,
      smallState,
    );
  });
});

/* ---------- action/push, action/remove (array shape stress) ---------- */

describe('applyAction · action/push', () => {
  bench('append to array of 100', () => {
    applyAction(
      arrayState,
      ['action/push', ['items'], { id: 'new', value: 999 }] as Action,
      arrayState,
    );
  });
});

describe('applyAction · action/remove', () => {
  // Build a primitive-array state since action/remove filters by strict
  // equality — object references don't match across spread clones.
  const primitiveArrayState = {
    tags: Array.from({ length: 100 }, (_, i) => `t${i}`),
  };
  bench('filter one entry from array of 100', () => {
    applyAction(
      primitiveArrayState,
      ['action/remove', ['tags'], 't50'] as Action,
      primitiveArrayState,
    );
  });
});

/* ---------- action/merge (object update at path) ---------- */

describe('applyAction · action/merge', () => {
  const profileState = {
    profile: { name: 'Ada', email: 'ada@example.com', role: 'user' },
  };
  bench('merge two keys into nested object', () => {
    applyAction(
      profileState,
      ['action/merge', ['profile'], { name: 'Lovelace', role: 'admin' }] as Action,
      profileState,
    );
  });
});

/* ---------- action/reset (whole-state vs. slice) ---------- */

describe('applyAction · action/reset', () => {
  bench('whole-state reset', () => {
    applyAction(wideState, ['action/reset'] as Action, wideState);
  });

  bench('slice reset (deep path)', () => {
    applyAction(
      nestedState,
      ['action/reset', ['level1', 'level2', 'level3']] as Action,
      nestedState,
    );
  });
});

/* ---------- action/batch (the multi-dispatch path) ---------- */

describe('applyAction · action/batch', () => {
  const counterState = {
    counters: Object.fromEntries(
      Array.from({ length: 100 }, (_, i) => [`c${i}`, 0]),
    ) as Record<string, number>,
  };

  const batch1: Action[] = [['action/increment', ['counters', 'c0']]];
  const batch10: Action[] = Array.from(
    { length: 10 },
    (_, i) => ['action/increment', ['counters', `c${i}`]] as Action,
  );
  const batch100: Action[] = Array.from(
    { length: 100 },
    (_, i) => ['action/increment', ['counters', `c${i}`]] as Action,
  );

  bench('batch of 1', () => {
    applyAction(counterState, ['action/batch', batch1] as Action, counterState);
  });

  bench('batch of 10', () => {
    applyAction(counterState, ['action/batch', batch10] as Action, counterState);
  });

  bench('batch of 100', () => {
    applyAction(counterState, ['action/batch', batch100] as Action, counterState);
  });
});
