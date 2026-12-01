/**
 * Clock, countdown, expiry and time-ago hooks on one shared clock.
 *
 * @packageDocumentation
 */
// Shared external store + low-level hook
export { subscribe, getSnapshot } from './clock.js';
export { useClock } from './useClock.js';

// Derived display hooks
export {
  formatCountdown,
  useCountdown,
  type CountdownView,
} from './useCountdown.js';
export { timeAgo, useTimeAgo } from './useTimeAgo.js';

// Side-effecting primitive (one-shot timer)
export { useExpiry } from './useExpiry.js';
