import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { __resetForTest, getSnapshot, subscribe } from './clock.js';

afterEach(() => {
  __resetForTest();
  vi.useRealTimers();
});

describe('clock subscription lifecycle', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    __resetForTest();
  });

  test('starts the interval when the first subscriber attaches', () => {
    const fn = vi.fn();
    const before = vi.getTimerCount();
    const unsub = subscribe(fn);
    expect(vi.getTimerCount()).toBe(before + 1);

    vi.advanceTimersByTime(1000);
    expect(fn).toHaveBeenCalledTimes(1);

    unsub();
  });

  test('coalesces multiple subscribers onto one interval', () => {
    const a = vi.fn();
    const b = vi.fn();
    const before = vi.getTimerCount();
    const unsubA = subscribe(a);
    const unsubB = subscribe(b);
    // Still only one interval, no matter how many subscribers.
    expect(vi.getTimerCount()).toBe(before + 1);

    vi.advanceTimersByTime(1000);
    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);

    unsubA();
    unsubB();
  });

  test('stops the interval when the last subscriber leaves', () => {
    const fn = vi.fn();
    const before = vi.getTimerCount();
    const unsub = subscribe(fn);
    expect(vi.getTimerCount()).toBe(before + 1);

    unsub();
    expect(vi.getTimerCount()).toBe(before);
  });

  test('snapshot advances with the clock', () => {
    const startMs = getSnapshot();
    const fn = vi.fn();
    const unsub = subscribe(fn);
    vi.advanceTimersByTime(3000);
    expect(getSnapshot()).toBeGreaterThanOrEqual(startMs + 3000);
    unsub();
  });
});
