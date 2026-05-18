import { describe, expect, test } from 'vitest';
import { amountValid, newTxMachine } from '../machines';
import { makeState } from './fixtures';

describe('newTxMachine — shape', () => {
  test('is named "draft" and starts at idle', () => {
    expect(newTxMachine.name).toBe('draft');
    expect(newTxMachine.initialState).toBe('idle');
  });

  test('declares every mode used by the UI', () => {
    expect(Object.keys(newTxMachine.states).sort()).toEqual(
      ['amount', 'done', 'failed', 'idle', 'recipient', 'review', 'submitting'].sort(),
    );
  });
});

describe('newTxMachine — allowed transitions', () => {
  // The full graph as a single table. If a transition is added, this is the one place to update.
  const expected: Record<string, string[]> = {
    idle: ['amount'],
    amount: ['idle', 'recipient'],
    recipient: ['amount', 'review'],
    review: ['recipient', 'submitting'],
    submitting: ['done', 'failed'],
    done: ['idle'],
    failed: ['review', 'submitting'],
  };

  for (const [from, allowed] of Object.entries(expected)) {
    test(`${from} → [${allowed.join(', ')}]`, () => {
      expect(newTxMachine.states[from].allowedTransitions).toEqual(allowed);
    });
  }
});

describe('newTxMachine — invariants', () => {
  test('recipient mode requires a valid amount', () => {
    const recipient = newTxMachine.states.recipient.invariants!;
    expect(recipient(makeState({ draft: { ...makeState().draft, amount: '' } }))).toBe(
      'Enter a valid amount',
    );
    expect(
      recipient(makeState({ draft: { ...makeState().draft, amount: '0' } })),
    ).toBe('Enter a valid amount');
    expect(
      recipient(makeState({ draft: { ...makeState().draft, amount: '5' } })),
    ).toBeNull();
  });

  test('review mode requires a recipient', () => {
    const review = newTxMachine.states.review.invariants!;
    expect(
      review(makeState({ draft: { ...makeState().draft, recipientId: '' } })),
    ).toBe('Pick a recipient');
    expect(
      review(makeState({ draft: { ...makeState().draft, recipientId: 'u-2' } })),
    ).toBeNull();
  });
});

describe('newTxMachine — onEnter side-effects', () => {
  test('submitting fires the createTransaction async with prevent strategy and machine follow-ups', () => {
    const onEnter = newTxMachine.states.submitting.onEnter!;
    expect(onEnter).toEqual([
      [
        'action/async',
        'create-tx',
        'createTransaction',
        {
          strategy: 'prevent',
          onSuccess: [['machine/transition', 'draft', 'done']],
          onError: [['machine/transition', 'draft', 'failed']],
        },
      ],
    ]);
  });

  test('done delays back to idle and clears the form fields — but NOT completedId', () => {
    // completedId must survive the delay → idle transition so the
    // navigation effect in NewTxClient sees `mode === 'idle' &&
    // completedId !== null` in a single tick. Clearing it here would
    // batch with the mode change and the effect would never fire.
    const onEnter = newTxMachine.states.done.onEnter!;
    expect(onEnter).toEqual([
      [
        'machine/delay',
        'draft',
        'idle',
        1500,
        [
          ['action/save', ['draft', 'recipientId'], ''],
          ['action/save', ['draft', 'amount'], ''],
          ['action/save', ['draft', 'note'], ''],
        ],
      ],
    ]);
  });
});

describe('amountValid', () => {
  test.each([
    ['', false],
    ['0', false],
    ['-5', false],
    ['abc', false],
    ['1', true],
    ['12.50', true],
    ['0.01', true],
  ])('amountValid(%o) → %o', (input, expected) => {
    const state = makeState({ draft: { ...makeState().draft, amount: input } });
    expect(amountValid(state)).toBe(expected);
  });
});
