import { useSyncExternalStore } from 'react';
import { getSnapshot, subscribe } from './clock.js';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Format a "time ago" string from a timestamp and a reference `now`. */
export function timeAgo(timestamp: number, now: number): string {
  const delta = Math.max(0, now - timestamp);
  if (delta < 45 * SECOND) return 'just now';
  if (delta < HOUR) return `${Math.max(1, Math.floor(delta / MINUTE))}m ago`;
  if (delta < DAY) return `${Math.floor(delta / HOUR)}h ago`;
  return `${Math.floor(delta / DAY)}d ago`;
}

/**
 * Live "time ago" display. Re-renders only when the formatted string
 * crosses a boundary (e.g., "just now" → "1m ago", "5m ago" → "6m ago"),
 * not every clock tick.
 *
 * Implementation note: the selector is the FORMATTED STRING, not the
 * raw timestamp. `useSyncExternalStore` skips re-renders when the
 * snapshot is `Object.is`-equal — so 30 rows showing "5m ago" each
 * subscribe to the same 1Hz clock, but only the row(s) crossing into
 * "6m ago" actually re-render.
 */
export function useTimeAgo(timestamp: number): string {
  return useSyncExternalStore(
    subscribe,
    () => timeAgo(timestamp, getSnapshot()),
    () => timeAgo(timestamp, getSnapshot()),
  );
}
