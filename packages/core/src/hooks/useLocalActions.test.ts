import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { useLocalActions } from './useLocalActions.js';
import type { AsyncHandlerContext, StateMachineDefinition } from '../types.js';

afterEach(() => {
  vi.useRealTimers();
});

// Helper: build a handler whose returned promise can be resolved on demand.
function deferredHandler() {
  const calls: any[] = [];
  const resolvers: Array<(v: any) => void> = [];
  const rejecters: Array<(e: any) => void> = [];
  const signals: AbortSignal[] = [];
  const fn = vi.fn().mockImplementation((...args: any[]) => {
    const opts = args[args.length - 1] as { signal: AbortSignal };
    const userArgs = args.slice(0, -1);
    calls.push(userArgs);
    signals.push(opts.signal);
    return new Promise((res, rej) => {
      resolvers.push(res);
      rejecters.push(rej);
      opts.signal.addEventListener('abort', () =>
        rej(new Error('aborted')),
      );
    });
  });
  return { fn, calls, resolvers, rejecters, signals };
}

describe('useLocalActions — prevent strategy', () => {
  test('blocks duplicate dispatches while one is in flight; allows after completion', async () => {
    const h = deferredHandler();
    const { result } = renderHook(() =>
      useLocalActions({}, { fetchUser: h.fn }),
    );

    // First dispatch — runs.
    act(() => {
      result.current.dispatch(['action/async-prevent', 'op', 'fetchUser']);
    });
    expect(h.fn).toHaveBeenCalledTimes(1);
    expect(result.current.isLoading('op')).toBe(true);

    // Duplicate while loading — blocked.
    act(() => {
      result.current.dispatch(['action/async-prevent', 'op', 'fetchUser']);
    });
    expect(h.fn).toHaveBeenCalledTimes(1);

    // Resolve first.
    await act(async () => {
      h.resolvers[0]('first');
    });
    expect(result.current.isLoading('op')).toBe(false);
    expect(result.current.getData('op')).toBe('first');

    // After completion, future dispatches go through.
    act(() => {
      result.current.dispatch(['action/async-prevent', 'op', 'fetchUser']);
    });
    expect(h.fn).toHaveBeenCalledTimes(2);
  });
});

describe('useLocalActions — cancel strategy', () => {
  test('aborts the in-flight signal and starts a new operation', async () => {
    const h = deferredHandler();
    const { result } = renderHook(() =>
      useLocalActions({}, { fetch: h.fn }),
    );

    act(() => {
      result.current.dispatch(['action/async-cancel', 'op', 'fetch', 'a']);
    });
    expect(h.fn).toHaveBeenCalledTimes(1);
    expect(h.signals[0].aborted).toBe(false);

    act(() => {
      result.current.dispatch(['action/async-cancel', 'op', 'fetch', 'b']);
    });
    expect(h.fn).toHaveBeenCalledTimes(2);
    expect(h.signals[0].aborted).toBe(true);
    expect(h.signals[1].aborted).toBe(false);
  });
});

describe('useLocalActions — queue strategy', () => {
  test('enqueues subsequent dispatches and drains them in order on success', async () => {
    const h = deferredHandler();
    const { result } = renderHook(() =>
      useLocalActions({}, { task: h.fn }),
    );

    act(() => {
      result.current.dispatch(['action/async-queue', 'op', 'task', 'a']);
      result.current.dispatch(['action/async-queue', 'op', 'task', 'b']);
      result.current.dispatch(['action/async-queue', 'op', 'task', 'c']);
    });

    // Only the first runs immediately.
    expect(h.fn).toHaveBeenCalledTimes(1);
    expect(h.calls).toEqual([['a']]);

    // Resolve first → second drains.
    await act(async () => {
      h.resolvers[0]('a-done');
    });
    expect(h.fn).toHaveBeenCalledTimes(2);
    expect(h.calls).toEqual([['a'], ['b']]);

    // Resolve second → third drains.
    await act(async () => {
      h.resolvers[1]('b-done');
    });
    expect(h.fn).toHaveBeenCalledTimes(3);
    expect(h.calls).toEqual([['a'], ['b'], ['c']]);
  });

  test('cancel drops the queued backlog instead of resuming it', async () => {
    const h = deferredHandler();
    const { result } = renderHook(() =>
      useLocalActions({}, { task: h.fn }),
    );

    // Queue: a runs, b + c queued.
    act(() => {
      result.current.dispatch(['action/async-queue', 'op', 'task', 'a']);
      result.current.dispatch(['action/async-queue', 'op', 'task', 'b']);
      result.current.dispatch(['action/async-queue', 'op', 'task', 'c']);
    });
    expect(h.calls).toEqual([['a']]);

    // Cancel: aborts a, runs d.
    act(() => {
      result.current.dispatch(['action/async-cancel', 'op', 'task', 'd']);
    });
    expect(h.calls).toEqual([['a'], ['d']]);
    expect(h.signals[0].aborted).toBe(true);

    // Resolve d. The queue from before the cancel should NOT replay.
    await act(async () => {
      h.resolvers[1]('d-done');
    });
    expect(h.fn).toHaveBeenCalledTimes(2);
    expect(h.calls).toEqual([['a'], ['d']]);
  });
});

describe('useLocalActions — actions()', () => {
  test('an empty list builds a handler that does nothing', () => {
    const { result } = renderHook(() => useLocalActions({ n: 1 }));
    expect(() => act(() => result.current.actions([])({}))).not.toThrow();
    expect(result.current.state).toEqual({ n: 1 });
  });
});

describe('useLocalActions — debounce strategy', () => {
  test('coalesces rapid dispatches and fires once after the delay', async () => {
    vi.useFakeTimers();
    const handler = vi.fn().mockResolvedValue('ok');
    const { result } = renderHook(() =>
      useLocalActions({}, { search: handler }),
    );

    act(() => {
      result.current.dispatch(['action/async-debounce', 'q', 'search', 100, 'a']);
      result.current.dispatch(['action/async-debounce', 'q', 'search', 100, 'b']);
      result.current.dispatch(['action/async-debounce', 'q', 'search', 100, 'c']);
    });

    expect(handler).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });

    expect(handler).toHaveBeenCalledTimes(1);
    // Last dispatch's args win.
    expect(handler.mock.calls[0][0]).toBe('c');
  });

  test('aborts a call still running when the next one starts', async () => {
    vi.useFakeTimers();
    const h = deferredHandler();
    const { result } = renderHook(() =>
      useLocalActions({ results: '' }, { search: h.fn }),
    );
    const search = (q: string): any => [
      'action/async',
      'q',
      'search',
      { strategy: 'debounce', delay: 100, onSuccess: [['action/save', ['results'], q]] },
      q,
    ];

    act(() => result.current.dispatch(search('a')));
    await act(async () => { await vi.advanceTimersByTimeAsync(150); });
    act(() => result.current.dispatch(search('ab')));
    await act(async () => { await vi.advanceTimersByTimeAsync(150); });

    expect(h.calls).toEqual([['a'], ['ab']]);
    expect(h.signals[0].aborted).toBe(true);
    await act(async () => { h.resolvers[1]('ok'); });
    // The first call's late result can't land over the second's.
    await act(async () => { h.resolvers[0]('stale'); });
    expect(result.current.state.results).toBe('ab');
    expect(result.current.getAsyncOp('q')?.status).toBe('success');
  });
});

describe('useLocalActions — action-level onSuccess / onError', () => {
  test('onSuccess fires after the operation resolves', async () => {
    const handler = vi.fn().mockResolvedValue('hi');
    const { result } = renderHook(() =>
      useLocalActions(
        { greeting: '' as string },
        { fetch: handler },
      ),
    );

    await act(async () => {
      result.current.dispatch([
        'action/async',
        'op',
        'fetch',
        { onSuccess: [['action/save', ['greeting'], 'hi!']] },
      ]);
    });

    expect(result.current.state.greeting).toBe('hi!');
    expect(result.current.getData('op')).toBe('hi');
  });

  test('handler-returned successActions still fires (escape hatch)', async () => {
    const handler = vi.fn().mockResolvedValue({
      data: 'foo',
      successActions: [['action/save', ['flag'], true]],
    });
    const { result } = renderHook(() =>
      useLocalActions({ flag: false }, { fetch: handler }),
    );

    await act(async () => {
      result.current.dispatch(['action/async', 'op', 'fetch']);
    });

    expect(result.current.state.flag).toBe(true);
  });
});

describe('useLocalActions — machine actions', () => {
  const trafficLight: StateMachineDefinition = {
    name: 'light',
    initialState: 'red',
    states: {
      red: { allowedTransitions: ['green'] },
      green: { allowedTransitions: ['yellow'] },
      yellow: { allowedTransitions: ['red'] },
    },
  };

  test('valid transition updates the mode in local state', () => {
    const { result } = renderHook(() =>
      useLocalActions({ light: { mode: 'red' } }, {}, [trafficLight]),
    );

    act(() => {
      result.current.dispatch(['machine/transition', 'light', 'green']);
    });
    expect(result.current.state.light.mode).toBe('green');
  });

  test('invalid transition records an error and leaves mode unchanged', () => {
    const { result } = renderHook(() =>
      useLocalActions({ light: { mode: 'red' } }, {}, [trafficLight]),
    );

    act(() => {
      result.current.dispatch(['machine/transition', 'light', 'yellow']);
    });
    expect(result.current.state.light.mode).toBe('red');
    expect((result.current.state.light as any).error).toMatch(
      /Invalid transition/,
    );
  });

  test('getMachine() reports current mode and allowed transitions', () => {
    const { result } = renderHook(() =>
      useLocalActions({ light: { mode: 'red' } }, {}, [trafficLight]),
    );

    const m = result.current.getMachine('light');
    expect(m.currentMode).toBe('red');
    expect(m.allowedTransitions).toEqual(['green']);
    expect(m.canTransitionTo('green')).toBe(true);
    expect(m.canTransitionTo('yellow')).toBe(false);
  });

  test('onEnter / onExit side effects fire on valid transition', () => {
    const wizard: StateMachineDefinition = {
      name: 'wizard',
      initialState: 'step1',
      states: {
        step1: {
          allowedTransitions: ['step2'],
          onExit: [['action/save', ['exited'], true]],
        },
        step2: {
          allowedTransitions: [],
          onEnter: [['action/save', ['entered'], true]],
        },
      },
    };
    const { result } = renderHook(() =>
      useLocalActions(
        { wizard: { mode: 'step1' }, exited: false, entered: false },
        {},
        [wizard],
      ),
    );

    act(() => {
      result.current.dispatch(['machine/transition', 'wizard', 'step2']);
    });
    expect(result.current.state.wizard.mode).toBe('step2');
    expect(result.current.state.exited).toBe(true);
    expect(result.current.state.entered).toBe(true);
  });
});

describe('useLocalActions — action/delete', () => {
  test('removes an object key entirely (not equivalent to save(undefined))', () => {
    const { result } = renderHook(() =>
      useLocalActions(
        { users: {} as Record<string, { name: string }> },
        {},
      ),
    );

    act(() => {
      result.current.dispatch(['action/save', ['users', 'a'], { name: 'Alice' }]);
      result.current.dispatch(['action/save', ['users', 'b'], { name: 'Bob' }]);
    });
    expect(Object.keys(result.current.state.users)).toEqual(['a', 'b']);

    act(() => {
      result.current.dispatch(['action/delete', ['users', 'a']]);
    });
    expect('a' in result.current.state.users).toBe(false);
    expect(result.current.state.users.b).toEqual({ name: 'Bob' });
  });

  test('splices a numeric array index instead of leaving a hole', () => {
    const { result } = renderHook(() =>
      useLocalActions({ tags: ['x', 'y', 'z'] as string[] }, {}),
    );

    act(() => {
      result.current.dispatch(['action/delete', ['tags', '1']]);
    });
    expect(result.current.state.tags).toEqual(['x', 'z']);
  });
});

describe('useLocalActions — _async slice in store state', () => {
  test('action/reset (no path) wipes _async along with user state', async () => {
    const handler = vi.fn().mockResolvedValue('result');
    const { result } = renderHook(() =>
      useLocalActions({ count: 0 }, { fetch: handler }),
    );

    await act(async () => {
      result.current.dispatch(['action/async', 'op', 'fetch']);
    });
    expect(result.current.getData('op')).toBe('result');

    act(() => {
      result.current.dispatch(['action/reset']);
    });

    expect(result.current.getAsyncOp('op')).toBeUndefined();
    expect((result.current.state as any)._async).toBeUndefined();
  });
});

describe('useLocalActions — machine reads committed state, not last render', () => {
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'idle',
    states: {
      idle: { allowedTransitions: ['a', 'loading'] },
      a: { allowedTransitions: ['b'] },
      b: { allowedTransitions: ['idle'] },
      loading: {
        allowedTransitions: ['done', 'failed'],
        onEnter: [
          [
            'action/async',
            'load',
            'load',
            {
              onSuccess: [['machine/transition', 'm', 'done']],
              onError: [['machine/transition', 'm', 'failed']],
            },
          ],
        ],
      },
      done: { allowedTransitions: ['idle'] },
      failed: { allowedTransitions: ['idle'] },
    },
  };

  test('chained transitions in one tick see the first transition', () => {
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'idle' } }, {}, [machine]),
    );
    act(() => {
      result.current.executeActions([
        ['machine/transition', 'm', 'a'],
        ['machine/transition', 'm', 'b'],
      ]);
    });
    expect(result.current.state.m.mode).toBe('b');
  });

  // Handler resolves on a microtask — before React re-renders — which is
  // the window where a render-synced stateRef would still read 'idle'.
  test.each([
    ['onSuccess', false, 'done'],
    ['onError', true, 'failed'],
  ])('onEnter async -> %s transition lands', async (_label, fail, expected) => {
    const handlers = {
      load: async () => {
        await Promise.resolve();
        if (fail) throw new Error('boom');
        return 1;
      },
    };
    const { result } = renderHook(() =>
      useLocalActions({ m: { mode: 'idle' } }, handlers, [machine]),
    );
    await act(async () => {
      result.current.dispatch(['machine/transition', 'm', 'loading']);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.state.m.mode).toBe(expected);
    expect((result.current.state as any).m.error).toBeUndefined();
  });
});

describe('useLocalActions — handler getState', () => {
  test('reads current state when called, including a save earlier in the same list', async () => {
    const seen: any[] = [];
    const handlers = {
      send: async ({ getState }: AsyncHandlerContext) => {
        seen.push(getState().form);
        return 'ok';
      },
    };
    const { result } = renderHook(() =>
      useLocalActions({ form: { name: '' } }, handlers),
    );

    // A handler built by this render still sends the newer value: the save
    // runs first and the async handler reads state when it's called.
    const submit = result.current.actions([
      ['action/save', ['form', 'name'], 'Ada'],
      ['action/async', 'send', 'send', { strategy: 'prevent' }],
    ]);
    await act(async () => {
      submit();
    });
    expect(seen).toEqual([{ name: 'Ada' }]);
    expect(result.current.getData('send')).toBe('ok');
  });

  test('a later call to getState sees changes made while the handler awaited', async () => {
    let release!: () => void;
    const reads: string[] = [];
    const handlers = {
      send: async ({ getState }: AsyncHandlerContext) => {
        reads.push(getState().name);
        await new Promise<void>((r) => (release = r));
        reads.push(getState().name);
      },
    };
    const { result } = renderHook(() => useLocalActions({ name: 'a' }, handlers));

    act(() => {
      result.current.dispatch(['action/async', 'send', 'send']);
    });
    act(() => {
      result.current.dispatch(['action/save', ['name'], 'b']);
    });
    await act(async () => {
      release();
    });
    expect(reads).toEqual(['a', 'b']);
  });
});
