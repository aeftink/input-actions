/**
 * Micro-benchmarks for `StateMachineValidator`. `validateTransition` runs
 * on every dispatched machine action; it should stay cheap regardless of
 * machine size.
 *
 * Three machine scales (5 / 50 / 500 states) cover toy → realistic → "you
 * probably shouldn't but this is the bound" sizes. We also bench the
 * invariant path because that's where user code runs during the validator
 * call, and an expensive invariant can dominate the cost.
 */
import { bench, describe } from 'vitest';
import type { StateMachineDefinition } from '../types.js';
import { StateMachineValidator } from './fsm.js';

function makeRingMachine(stateCount: number): StateMachineDefinition {
  // Ring topology: each state allows exactly one transition forward.
  const states: StateMachineDefinition['states'] = {};
  for (let i = 0; i < stateCount; i++) {
    states[`s${i}`] = {
      allowedTransitions: [`s${(i + 1) % stateCount}`],
    };
  }
  return { name: 'ring', initialState: 's0', states };
}

function makeMachineWithInvariant(
  stateCount: number,
  invariantCost: 'cheap' | 'expensive',
): StateMachineDefinition {
  const states: StateMachineDefinition['states'] = {};
  for (let i = 0; i < stateCount; i++) {
    states[`s${i}`] = {
      allowedTransitions: [`s${(i + 1) % stateCount}`],
      invariants:
        invariantCost === 'cheap'
          ? (state: any) => (state?.ready ? null : null)
          : (state: any) => {
              // O(N) work simulating a non-trivial check across many keys.
              let total = 0;
              for (const k of Object.keys(state)) total += k.length;
              return total > 0 ? null : 'empty state';
            },
    };
  }
  return { name: 'gated', initialState: 's0', states };
}

/* ---------- Scaling by machine size ---------- */

describe('StateMachineValidator.validateTransition · machine size', () => {
  const v5 = new StateMachineValidator([makeRingMachine(5)]);
  bench('5 states', () => {
    v5.validateTransition('ring', {}, 's0', 's1');
  });

  const v50 = new StateMachineValidator([makeRingMachine(50)]);
  bench('50 states', () => {
    v50.validateTransition('ring', {}, 's0', 's1');
  });

  const v500 = new StateMachineValidator([makeRingMachine(500)]);
  bench('500 states', () => {
    v500.validateTransition('ring', {}, 's0', 's1');
  });
});

/* ---------- Verdict types — allowed vs. rejected vs. unknown ---------- */

describe('StateMachineValidator.validateTransition · verdict path', () => {
  const v = new StateMachineValidator([makeRingMachine(50)]);

  bench('allowed transition', () => {
    v.validateTransition('ring', {}, 's0', 's1');
  });

  bench('rejected transition (not in allowedTransitions)', () => {
    v.validateTransition('ring', {}, 's0', 's25');
  });

  bench('unknown current state', () => {
    v.validateTransition('ring', {}, 'sX', 's1');
  });

  bench('unknown target state', () => {
    v.validateTransition('ring', {}, 's0', 'sY');
  });
});

/* ---------- Invariant evaluation cost ---------- */

describe('StateMachineValidator.validateTransition · invariant cost', () => {
  const wideState = Object.fromEntries(
    Array.from({ length: 100 }, (_, i) => [`key${i}`, i]),
  );

  const vCheap = new StateMachineValidator([
    makeMachineWithInvariant(10, 'cheap'),
  ]);
  bench('cheap invariant, 10-state machine', () => {
    vCheap.validateTransition('gated', wideState, 's0', 's1');
  });

  const vExpensive = new StateMachineValidator([
    makeMachineWithInvariant(10, 'expensive'),
  ]);
  bench('O(N) invariant over 100-key state, 10-state machine', () => {
    vExpensive.validateTransition('gated', wideState, 's0', 's1');
  });
});

/* ---------- Multiple machines registered together ---------- */

describe('StateMachineValidator · multi-machine registry', () => {
  const v10 = new StateMachineValidator(
    Array.from({ length: 10 }, (_, i) => ({
      ...makeRingMachine(10),
      name: `m${i}`,
    })),
  );
  bench('10 machines registered, single lookup-and-validate', () => {
    v10.validateTransition('m5', {}, 's0', 's1');
  });

  const v100 = new StateMachineValidator(
    Array.from({ length: 100 }, (_, i) => ({
      ...makeRingMachine(10),
      name: `m${i}`,
    })),
  );
  bench('100 machines registered, single lookup-and-validate', () => {
    v100.validateTransition('m50', {}, 's0', 's1');
  });
});
