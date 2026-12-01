import { describe, expect, test } from 'vitest';
import { initialState, prepareUIData } from './prepare';

describe('prepareUIData', () => {
  test('drops deleted todo slots and derives hasDraft from trimmed text', () => {
    const ui = prepareUIData({
      ...initialState,
      draft: '   ',
      todos: {
        a: { id: 'a', text: 'kept', done: false },
        b: undefined,
      },
    });
    expect(ui.visibleTodos).toEqual([{ id: 'a', text: 'kept', done: false }]);
    expect(ui.hasDraft).toBe(false);
    expect(prepareUIData({ ...initialState, draft: ' x ' }).hasDraft).toBe(true);
  });
});
