import { useClock } from './useClock.js';

/** What `useCountdown` returns. All false/0 when `expiresAt` is null. */
export interface CountdownView {
  /** Milliseconds left, never negative. */
  remainingMs: number;
  /** The target is set and still in the future. */
  isActive: boolean;
  /** The target is set and has passed. */
  isExpired: boolean;
}

const INACTIVE: CountdownView = {
  remainingMs: 0,
  isActive: false,
  isExpired: false,
};

/**
 * Derive a countdown from an absolute target timestamp. Re-renders the
 * caller once per second while the countdown is active (until the
 * target is reached, then a final tick to surface `isExpired`).
 *
 * Pass `null` when there's no active target; the hook is safe to
 * always-call, and returns an inactive view.
 *
 * The store should hold the stable `expiresAt` timestamp; this hook
 * derives the view. That separation is the whole point — the per-tick
 * count is not a domain fact and shouldn't be persisted.
 */
export function useCountdown(expiresAt: number | null): CountdownView {
  const now = useClock();
  if (expiresAt === null) return INACTIVE;
  const remainingMs = Math.max(0, expiresAt - now);
  return {
    remainingMs,
    isActive: remainingMs > 0,
    isExpired: remainingMs === 0,
  };
}

/** Format a duration in milliseconds as `M:SS`. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
