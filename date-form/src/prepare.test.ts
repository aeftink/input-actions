import { describe, expect, test } from 'vitest';
import { prepareButton, prepareDateField, prepareDateRange, prepareUIData } from './prepare';
import { initialState, type AppState } from './state';
import { isValidDateFormat, isValidRange } from './validation';

const withState = (patch: {
  date?: Partial<AppState['date']>;
  from?: Partial<AppState['range']['from']>;
  to?: Partial<AppState['range']['to']>;
}): AppState => ({
  ...initialState,
  date: { ...initialState.date, ...patch.date },
  range: {
    from: { ...initialState.range.from, ...patch.from },
    to: { ...initialState.range.to, ...patch.to },
  },
});

describe('validation predicates', () => {
  test('date format and range', () => {
    expect(isValidDateFormat('2024-01-02')).toBe(true);
    expect(isValidDateFormat('2024-1-2')).toBe(false);
    expect(isValidRange('2024-01-01', '2024-01-02')).toBe(true);
    expect(isValidRange('2024-01-02', '2024-01-02')).toBe(false);
    expect(isValidRange('2024-01-01', 'nope')).toBe(false);
  });
});

describe('prepareDateField', () => {
  test('hides errors until validating, then shows the format message', () => {
    const typing = prepareDateField(withState({ date: { value: '2023' } }), ['date'], 'Date');
    expect(typing.error).toBe(false);
    expect(typing.message).toBeUndefined();
    expect(typing.blurActions).toEqual([['action/save', ['date', 'validating'], true]]);

    const blurred = prepareDateField(
      withState({ date: { value: '2023', validating: true } }),
      ['date'],
      'Date',
    );
    expect(blurred.error).toBe(true);
    expect(blurred.message).toBe('Incorrect date format — use YYYY-MM-DD');
    // While validating, typing clears the flag and blur does nothing more.
    expect(blurred.inputActions).toEqual([
      ['action/save', ['date', 'value'], 'event/target.value'],
      ['action/save', ['date', 'validating'], false],
    ]);
    expect(blurred.blurActions).toEqual([]);
  });

  test('blurring an empty field has no actions', () => {
    const props = prepareDateField(initialState, ['range', 'from'], 'From');
    expect(props.blurActions).toEqual([]);
    expect(props.placeholder).toBe('YYYY-MM-DD');
  });
});

describe('prepareDateRange', () => {
  test('flags both legs with one message when end is not after start', () => {
    const range = prepareDateRange(
      withState({ from: { value: '2024-06-10' }, to: { value: '2024-06-01' } }),
    );
    expect(range.error).toBe(true);
    expect(range.message).toBe('End date must be after start date');
    expect(range.from.error).toBe(true);
    expect(range.to.error).toBe(true);
  });

  test('does not raise a range error until both legs are filled', () => {
    const range = prepareDateRange(withState({ from: { value: '2024-06-10' } }));
    expect(range.message).toBeUndefined();
    expect(range.from.error).toBe(false);
  });
});

describe('prepareButton / prepareUIData', () => {
  test('disabled with no click actions until the whole form is valid', () => {
    expect(prepareButton(initialState)).toEqual({
      text: 'Submit',
      enabled: false,
      clickActions: [],
    });

    const valid = withState({
      date: { value: '2024-05-01' },
      from: { value: '2024-06-01' },
      to: { value: '2024-06-20' },
    });
    const button = prepareUIData(valid).button;
    expect(button.enabled).toBe(true);
    expect(button.clickActions[0]).toEqual([
      'action/save',
      ['lastSubmission'],
      { date: '2024-05-01', from: '2024-06-01', to: '2024-06-20' },
    ]);
  });
});
