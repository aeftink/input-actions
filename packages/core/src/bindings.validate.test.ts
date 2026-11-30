import { describe, expect, test } from 'vitest';
import { validateBindings } from './bindings.js';
import { StateMachineValidator } from './core/fsm.js';
import type { BindingsRecord, StateMachineDefinition } from './types.js';

const door: StateMachineDefinition = {
  name: 'door',
  initialState: 'closed',
  states: {
    closed: { allowedTransitions: ['open', 'locked'] },
    open: { allowedTransitions: ['closed'] },
    locked: { allowedTransitions: ['closed'] },
  },
};
const validator = new StateMachineValidator([door]);

describe('validateBindings', () => {
  test('flat entries are not checked', () => {
    expect(validateBindings({ a: { onClick: [] } }, undefined)).toEqual({ problems: [], uncovered: [] });
  });

  test('a fully covered machine-rooted entry is clean', () => {
    const b: BindingsRecord = {
      d: { machine: 'door', modes: { closed: {}, open: {}, locked: {} } },
    };
    expect(validateBindings(b, validator)).toEqual({ problems: [], uncovered: [] });
  });

  test('a default covers every mode', () => {
    const b: BindingsRecord = { d: { machine: 'door', modes: { open: {} }, default: {} } };
    expect(validateBindings(b, validator)).toEqual({ problems: [], uncovered: [] });
  });

  test('unknown modes keys are problems, one per key', () => {
    const b: BindingsRecord = {
      d: { machine: 'door', modes: { opne: {}, lockd: {}, closed: {} }, default: {} },
    };
    const { problems } = validateBindings(b, validator);
    expect(problems).toEqual([
      'binding "d": mode "opne" is not a state of machine "door". States: [closed, open, locked]',
      'binding "d": mode "lockd" is not a state of machine "door". States: [closed, open, locked]',
    ]);
  });

  test('an unknown machine is a problem, and its modes are not checked', () => {
    const b: BindingsRecord = { g: { machine: 'gate', modes: { x: {} } } };
    expect(validateBindings(b, validator)).toEqual({
      problems: ['binding "g": machine "gate" is not a configured state machine'],
      uncovered: [],
    });
  });

  test('no validator: every machine-rooted entry is a problem', () => {
    const b: BindingsRecord = { d: { machine: 'door', modes: {} } };
    expect(validateBindings(b, undefined).problems).toHaveLength(1);
  });

  test('uncovered modes without a default are listed separately', () => {
    const b: BindingsRecord = { d: { machine: 'door', modes: { closed: {} } } };
    expect(validateBindings(b, validator)).toEqual({
      problems: [],
      uncovered: ['binding "d": no handlers in modes [open, locked] (no default)'],
    });
  });
});
