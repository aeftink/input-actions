// "Now" while the shared tick isn't running: on the server, where nothing
// subscribes, and in the browser before the first subscriber mounts.
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { __resetForTest, getSnapshot, subscribe } from './clock.js';
import { useTimeAgo } from './useTimeAgo.js';

const START = Date.UTC(2026, 0, 1);
const DAY = 24 * 60 * 60 * 1000;

function Label({ at }: { at: number }) {
  return <span>{useTimeAgo(at)}</span>;
}

beforeEach(() => {
  vi.useFakeTimers({ now: START });
  __resetForTest();
});
afterEach(() => {
  __resetForTest();
  vi.useRealTimers();
});

describe('clock without a running tick', () => {
  test('a server render uses the current time, not when the module loaded', () => {
    // The process has been up three days; an hour-old item is rendered.
    vi.setSystemTime(START + 3 * DAY);
    const html = renderToString(<Label at={START + 3 * DAY - 60 * 60 * 1000} />);
    expect(html).toContain('1h ago');
  });

  test('the first read after an idle stretch is current', () => {
    vi.setSystemTime(START + 10 * 60 * 1000);
    expect(getSnapshot()).toBe(START + 10 * 60 * 1000);
  });

  test('reads within a second return the same value', () => {
    // React requires repeated reads in one render to agree.
    vi.setSystemTime(START + 5000);
    const a = getSnapshot();
    vi.setSystemTime(START + 5500);
    expect(getSnapshot()).toBe(a);
  });

  test('a new subscriber starts from the current time', () => {
    vi.setSystemTime(START + 10 * 60 * 1000);
    const unsub = subscribe(() => {});
    expect(getSnapshot()).toBe(START + 10 * 60 * 1000);
    unsub();
  });
});
