import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { __resetForTest } from './clock.js';
import { formatCountdown, useCountdown } from './useCountdown.js';

afterEach(() => {
  __resetForTest();
  vi.useRealTimers();
});

describe('useCountdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __resetForTest();
  });

  test('inactive when target is null', () => {
    const { result } = renderHook(() => useCountdown(null));
    expect(result.current.isActive).toBe(false);
    expect(result.current.remainingMs).toBe(0);
  });

  test('reports remaining time and ticks down', () => {
    const start = Date.now();
    const target = start + 5_000;
    const { result } = renderHook(() => useCountdown(target));

    expect(result.current.isActive).toBe(true);
    expect(result.current.remainingMs).toBeGreaterThanOrEqual(4_500);
    expect(result.current.remainingMs).toBeLessThanOrEqual(5_000);

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.remainingMs).toBeGreaterThanOrEqual(2_500);
    expect(result.current.remainingMs).toBeLessThanOrEqual(3_500);
  });

  test('reports expired when remaining hits zero', () => {
    const target = Date.now() + 1_000;
    const { result } = renderHook(() => useCountdown(target));
    expect(result.current.isExpired).toBe(false);

    act(() => {
      vi.advanceTimersByTime(1_500);
    });
    expect(result.current.isExpired).toBe(true);
    expect(result.current.isActive).toBe(false);
  });
});

describe('formatCountdown', () => {
  test('renders M:SS', () => {
    expect(formatCountdown(0)).toBe('0:00');
    expect(formatCountdown(5_000)).toBe('0:05');
    expect(formatCountdown(65_000)).toBe('1:05');
    expect(formatCountdown(605_000)).toBe('10:05');
  });

  test('clamps negative durations', () => {
    expect(formatCountdown(-1000)).toBe('0:00');
  });
});
