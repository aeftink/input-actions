/**
 * Module-scope clock. Singleton subscribable that ticks every second, with
 * lazy start/stop based on subscriber count. Nothing here ever touches an
 * application store — this is *environment state*, observed via
 * `useSyncExternalStore`.
 *
 * One `setInterval` per page lifetime. N components subscribing pay
 * O(N) per tick (the listener iteration) but only re-render when their
 * derived selector value changes.
 *
 * Exported `subscribe` + `getSnapshot` follow the `useSyncExternalStore`
 * contract directly so consumer hooks can compose with selectors.
 */

type Listener = () => void;

const listeners = new Set<Listener>();
let nowMs: number = Date.now();
let intervalId: ReturnType<typeof setInterval> | null = null;

/** How often the shared clock ticks. 1Hz is enough for human-scale UI
 *  (countdowns, "X ago" strings). Override at module init if needed. */
const TICK_MS = 1000;

function tick(): void {
  nowMs = Date.now();
  for (const fn of listeners) fn();
}

// While the tick isn't running, `nowMs` isn't advancing: on the server,
// where nothing subscribes, and in the browser between the last subscriber
// leaving and the next arriving. Catch up on read, at most once per tick
// period, so repeated reads in one render agree (React requires it).
function catchUp(): void {
  const t = Date.now();
  if (t - nowMs >= TICK_MS) nowMs = t;
}

function startIfNeeded(): void {
  if (intervalId !== null) return;
  catchUp();
  intervalId = setInterval(tick, TICK_MS);
}

function stopIfIdle(): void {
  if (intervalId !== null && listeners.size === 0) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

/**
 * useSyncExternalStore-compatible subscribe. Adds the listener, lazily
 * starts the interval if this is the first subscriber, and returns the
 * teardown that removes the listener and (if it was the last) stops the
 * interval.
 */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  startIfNeeded();
  return () => {
    listeners.delete(listener);
    stopIfIdle();
  };
}

/**
 * useSyncExternalStore-compatible snapshot: wall-clock ms, at most one
 * tick period old. Also the server snapshot, so server renders use the
 * request's time rather than when the module loaded.
 */
export function getSnapshot(): number {
  if (intervalId === null) catchUp();
  return nowMs;
}

/** Test helper — force the clock to advance and notify listeners
 *  synchronously. Useful in tests that don't use fake timers. */
export function __advanceForTest(toMs: number): void {
  nowMs = toMs;
  for (const fn of listeners) fn();
}

/** Test helper — reset the clock to a known state. Tests that mount
 *  components which subscribe should call this between cases to keep
 *  the singleton predictable. */
export function __resetForTest(): void {
  if (intervalId !== null) {
    clearInterval(intervalId);
    intervalId = null;
  }
  listeners.clear();
  nowMs = Date.now();
}
