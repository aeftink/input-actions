import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { useExpiry } from './useExpiry.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('useExpiry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  test('fires once at the target timestamp', () => {
    const cb = vi.fn();
    const target = Date.now() + 1_000;
    renderHook(() => useExpiry(target, cb));

    expect(cb).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1_100);
    });
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('fires synchronously if the target is already past', () => {
    const cb = vi.fn();
    renderHook(() => useExpiry(Date.now() - 1_000, cb));
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('does nothing when target is null', () => {
    const cb = vi.fn();
    renderHook(() => useExpiry(null, cb));
    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(cb).not.toHaveBeenCalled();
  });

  test('clears the timer on unmount', () => {
    const cb = vi.fn();
    const { unmount } = renderHook(() => useExpiry(Date.now() + 1_000, cb));
    unmount();
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(cb).not.toHaveBeenCalled();
  });

  test('re-arms when target changes', () => {
    const cb = vi.fn();
    const { rerender } = renderHook(
      ({ target }: { target: number | null }) => useExpiry(target, cb),
      { initialProps: { target: Date.now() + 5_000 } },
    );

    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(cb).not.toHaveBeenCalled();

    // Bring the target much closer; old timer should be cancelled.
    rerender({ target: Date.now() + 500 });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(cb).toHaveBeenCalledTimes(1);
  });

  test('uses the latest callback without re-arming the timeout', () => {
    const a = vi.fn();
    const b = vi.fn();
    const target = Date.now() + 1_000;
    const { rerender } = renderHook(
      ({ cb }: { cb: () => void }) => useExpiry(target, cb),
      { initialProps: { cb: a } },
    );

    // Swap the callback halfway through. The internal ref grabs the
    // latest; the timer itself isn't re-armed.
    act(() => {
      vi.advanceTimersByTime(500);
    });
    rerender({ cb: b });
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(a).not.toHaveBeenCalled();
    expect(b).toHaveBeenCalledTimes(1);
  });
});
