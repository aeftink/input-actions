// Shared external store + low-level hook
export { subscribe, getSnapshot } from './clock';
export { useClock } from './useClock';

// Derived display hooks
export {
  formatCountdown,
  useCountdown,
  type CountdownView,
} from './useCountdown';
export { timeAgo, useTimeAgo } from './useTimeAgo';

// Side-effecting primitive (one-shot timer)
export { useExpiry } from './useExpiry';
