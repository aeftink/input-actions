import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useLocalActions } from '../hooks/useLocalActions.js';
import { searchAsYouType } from './helpers.js';

afterEach(() => vi.useRealTimers());

describe('searchAsYouType', () => {
  test('saves every keystroke, searches once typing pauses for `delay`', async () => {
    vi.useFakeTimers();
    const search = vi.fn().mockResolvedValue([]);
    const { result } = renderHook(() =>
      useLocalActions({ query: '' }, { search }),
    );
    const onChange = (value: string) =>
      act(() =>
        result.current.actions(searchAsYouType('q', 'search', ['query'], 300))({
          target: { value },
        } as any),
      );

    onChange('r');
    onChange('re');
    onChange('rea');
    expect(result.current.state.query).toBe('rea');

    await act(async () => { await vi.advanceTimersByTimeAsync(299); });
    expect(search).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(1); });
    expect(search).toHaveBeenCalledTimes(1);
    expect(search.mock.calls[0][0]).toBe('rea');
  });
});
