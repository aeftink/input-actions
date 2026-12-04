import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

// The Redux store is a module singleton, so each test loads a fresh app.
async function renderApp() {
  vi.resetModules();
  const { default: App } = await import('./App');
  render(<App />);
}

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

// mockBackend.connect fails when Math.random() * 6 < 1.
const CONNECT_OK = 0.5;
const CONNECT_FAIL = 0.1;

async function connect() {
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  await advance(700);
}

const typeDraft = (value: string) =>
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(CONNECT_OK);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('chat', () => {
  test('connection machine: disconnected -> connecting -> connected -> disconnected', async () => {
    await renderApp();
    expect(screen.getByText('Disconnected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Queue' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
    // The machine-rooted binding has no handlers in `connecting`, so the
    // button disappears until the async op closes the cycle.
    expect(screen.getByText('Connecting...')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Connect' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Disconnect' })).toBeNull();

    await advance(700);
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send' })).toBeTruthy();
    // Presence ticker starts only while connected.
    expect(screen.getByText('Ana')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Disconnect' }));
    expect(screen.getByText('Disconnected')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect' })).toBeTruthy();
  });

  test('a failed connect returns to disconnected with the error, and a retry connects', async () => {
    vi.mocked(Math.random).mockReturnValue(CONNECT_FAIL);
    await renderApp();
    await connect();
    expect(screen.getByText('Disconnected')).toBeTruthy();
    expect(screen.getByText('— connection refused')).toBeTruthy();

    vi.mocked(Math.random).mockReturnValue(CONNECT_OK);
    await connect();
    expect(screen.getByText('Connected')).toBeTruthy();
    expect(screen.queryByText('— connection refused')).toBeNull();
  });

  test('online sends are queued and land in send order', async () => {
    await renderApp();
    await connect();

    typeDraft('first');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
    typeDraft('second');
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    // Queue strategy: one 350ms send at a time.
    await advance(350);
    expect(screen.getByText('first')).toBeTruthy();
    expect(screen.queryByText('second')).toBeNull();
    await advance(350);
    const texts = Array.from(document.querySelectorAll('.message-text')).map(
      (el) => el.textContent,
    );
    expect(texts).toEqual(['first', 'second']);
  });

  test('offline messages wait in the outbox and are sent, in order, on connect', async () => {
    await renderApp();
    typeDraft('one');
    fireEvent.click(screen.getByRole('button', { name: 'Queue' }));
    // tempId is `t-${Date.now()}`; step the frozen clock so keys stay unique.
    await advance(1);
    typeDraft('two');
    fireEvent.click(screen.getByRole('button', { name: 'Queue' }));

    expect(screen.getByRole('heading', { name: 'Outbox' })).toBeTruthy();
    expect(screen.getByText('one')).toBeTruthy();
    expect(screen.getByText('two')).toBeTruthy();
    expect(screen.getByText('No messages yet. Say hi 👋')).toBeTruthy();

    // onEnter('connected') runs flushOutbox, which empties the outbox and
    // queues one send per message (350ms each). The panel stays up until
    // the sends finish.
    await connect();
    await advance(700);
    expect(screen.queryByRole('heading', { name: 'Outbox' })).toBeNull();
    const texts = Array.from(document.querySelectorAll('.message-text')).map(
      (el) => el.textContent,
    );
    expect(texts).toEqual(['one', 'two']);
  });

  test('switching channels loads history, and search is debounced over loaded messages', async () => {
    await renderApp();
    fireEvent.click(screen.getByRole('button', { name: /# random/ }));
    expect(screen.getByText('Loading history for #random...')).toBeTruthy();
    await advance(500);
    expect(screen.getByText('lunch?')).toBeTruthy();

    const search = screen.getByPlaceholderText('Search messages...');
    fireEvent.change(search, { target: { value: 'lu' } });
    await advance(100);
    fireEvent.change(search, { target: { value: 'lunch' } });
    // Only the last keystroke survives the 200ms debounce, then a 400ms search.
    await advance(200);
    expect(screen.getByText('Searching for "lunch"...')).toBeTruthy();
    await advance(400);
    expect(screen.getByText('1 match for "lunch"')).toBeTruthy();
    expect(screen.getByText('lunch?')).toBeTruthy();
    expect(screen.queryByText('anyone else getting flaky tests on main?')).toBeNull();

    // Selecting a channel clears the search and shows the channel again.
    fireEvent.click(screen.getByRole('button', { name: /# random/ }));
    expect(screen.getByPlaceholderText('Search messages...')).toHaveProperty('value', '');
    expect(screen.getByText('anyone else getting flaky tests on main?')).toBeTruthy();
  });

  test('new channel modal keeps its form local and commits the channel globally', async () => {
    await renderApp();
    fireEvent.click(screen.getByRole('button', { name: 'New channel' }));
    const create = screen.getByRole('button', { name: 'Create' });
    expect(create).toHaveProperty('disabled', true);

    fireEvent.change(screen.getByPlaceholderText('channel-name'), {
      target: { value: 'Design Team' },
    });
    fireEvent.click(create);
    expect(screen.getByRole('button', { name: 'Creating...' })).toHaveProperty(
      'disabled',
      true,
    );

    await advance(600);
    expect(screen.queryByPlaceholderText('channel-name')).toBeNull();
    const row = screen.getByRole('button', { name: /# design-team/ });
    expect(row.className).toContain('active');
    await advance(500);
    expect(screen.getByText('No messages yet. Say hi 👋')).toBeTruthy();

    // Reopening shows a fresh form; Cancel closes without creating anything.
    fireEvent.click(screen.getByRole('button', { name: 'New channel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByPlaceholderText('channel-name')).toBeNull();
  });
});
