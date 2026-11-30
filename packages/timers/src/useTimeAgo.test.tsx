import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { __resetForTest } from './clock.js';
import { timeAgo, useTimeAgo } from './useTimeAgo.js';

afterEach(() => {
  __resetForTest();
  vi.useRealTimers();
});

describe('timeAgo formatter', () => {
  test('boundaries', () => {
    const now = 1_700_000_000_000;
    expect(timeAgo(now, now)).toBe('just now');
    expect(timeAgo(now - 30_000, now)).toBe('just now');
    expect(timeAgo(now - 60_000, now)).toBe('1m ago');
    expect(timeAgo(now - 5 * 60_000, now)).toBe('5m ago');
    expect(timeAgo(now - 3 * 3_600_000, now)).toBe('3h ago');
    expect(timeAgo(now - 2 * 86_400_000, now)).toBe('2d ago');
  });

  test('clamps negative (future) deltas to "just now"', () => {
    const now = 1_700_000_000_000;
    expect(timeAgo(now + 5_000, now)).toBe('just now');
  });
});

describe('useTimeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __resetForTest();
  });

  test('returns a live string and crosses boundaries', () => {
    const start = Date.now();
    const { result } = renderHook(() => useTimeAgo(start));
    expect(result.current).toBe('just now');

    act(() => {
      vi.advanceTimersByTime(70_000); // past 45s boundary
    });
    expect(result.current).toBe('1m ago');
  });
});
