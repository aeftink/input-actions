import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  StoreProvider,
  useActions,
  useAsyncOperation,
  useAsyncOperations,
  useDispatch,
  useStateMachine,
  useStore,
} from './StoreProvider.js';
import { createSimpleStore } from './adapters/SimpleAdapter.js';
import type { AsyncHandlerContext, AsyncHandlers, StateMachineDefinition } from '../types.js';

afterEach(() => {
  vi.useRealTimers();
});

function deferredHandler() {
  const calls: any[] = [];
  const resolvers: Array<(v: any) => void> = [];
  const signals: AbortSignal[] = [];
  const fn = vi.fn().mockImplementation((...args: any[]) => {
    const opts = args[args.length - 1] as { signal: AbortSignal };
    const userArgs = args.slice(0, -1);
    calls.push(userArgs);
    signals.push(opts.signal);
    return new Promise((res, rej) => {
      resolvers.push(res);
      opts.signal.addEventListener('abort', () => rej(new Error('aborted')));
    });
  });
  return { fn, calls, resolvers, signals };
}

function makeWrapper(
  store: ReturnType<typeof createSimpleStore>,
  asyncHandlers: AsyncHandlers = {},
  stateMachines: StateMachineDefinition[] = [],
) {
  return ({ children }: { children: React.ReactNode }) => (
    <StoreProvider
      store={store}
      asyncHandlers={asyncHandlers}
      stateMachines={stateMachines}
    >
      {children}
    </StoreProvider>
  );
}

const useStoreApi = () => ({
  state: useStore<any>(),
  dispatch: useDispatch(),
  ops: useAsyncOperations(),
});

describe('useStore — selector subscriptions', () => {
  test('selector re-renders only when the selected slice changes', () => {
    const store = createSimpleStore({ a: 0, b: 0 });
    const wrapper = makeWrapper(store);

    let renderCount = 0;
    const { result } = renderHook(
      () => {
        renderCount++;
        return useStore<{ a: number; b: number }, number>((s) => s.a);
      },
      { wrapper },
    );

    expect(renderCount).toBe(1);
    expect(result.current).toBe(0);

    // Dispatch to unrelated slice — selector returns same value, no re-render.
    act(() => {
      store.dispatch(['action/save', ['b'], 99]);
    });
    expect(renderCount).toBe(1);
    expect(result.current).toBe(0);

    // Dispatch to selected slice — re-render.
    act(() => {
      store.dispatch(['action/save', ['a'], 42]);
    });
    expect(renderCount).toBe(2);
    expect(result.current).toBe(42);
  });

  test('custom isEqual: shallow-equal skips re-renders on same-shape replacement', () => {
    const store = createSimpleStore({ list: [1, 2, 3] });
    const wrapper = makeWrapper(store);

    const shallowEqual = (a: number[], b: number[]) =>
      a.length === b.length && a.every((v, i) => v === b[i]);

    let renderCount = 0;
    const { result } = renderHook(
      () => {
        renderCount++;
        return useStore<{ list: number[] }, number[]>(
          (s) => s.list,
          shallowEqual,
        );
      },
      { wrapper },
    );

    expect(renderCount).toBe(1);

    // Replace the array with a new one containing the same values.
    act(() => {
      store.dispatch(['action/save', ['list'], [1, 2, 3]]);
    });
    // shallowEqual treats them as equal — no re-render.
    expect(renderCount).toBe(1);
    expect(result.current).toEqual([1, 2, 3]);

    // Different contents — should re-render.
    act(() => {
      store.dispatch(['action/save', ['list'], [1, 2, 4]]);
    });
    expect(renderCount).toBe(2);
    expect(result.current).toEqual([1, 2, 4]);
  });

  test('no selector: behaves like before (re-renders on every change)', () => {
    const store = createSimpleStore({ a: 0, b: 0 });
    const wrapper = makeWrapper(store);

    let renderCount = 0;
    const { result } = renderHook(
      () => {
        renderCount++;
        return useStore<{ a: number; b: number }>();
      },
      { wrapper },
    );

    expect(renderCount).toBe(1);

    act(() => {
      store.dispatch(['action/save', ['b'], 1]);
    });
    expect(renderCount).toBe(2);
    expect(result.current.b).toBe(1);
  });
});

describe('useAsyncOperation / useStateMachine — narrowed subscriptions', () => {
  test('useAsyncOperation does not re-render on unrelated _async changes', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const wrapper = makeWrapper(store, { fetch: h.fn });

    const { result: dispatchHook } = renderHook(useStoreApi, { wrapper });

    let renderCount = 0;
    renderHook(
      () => {
        renderCount++;
        return useAsyncOperation('op-a', { clearOnUnmount: false });
      },
      { wrapper },
    );
    expect(renderCount).toBe(1);

    // Run a totally different op — op-a's hook should not re-render.
    await act(async () => {
      dispatchHook.current.dispatch(['action/async', 'op-b', 'fetch']);
      h.resolvers[0]('done');
    });
    expect(renderCount).toBe(1);

    // Now run op-a — this one DOES change op-a's slot. Dispatch and resolve
    // in separate act() blocks so React commits between them and we see the
    // distinct loading-then-success renders.
    act(() => {
      dispatchHook.current.dispatch(['action/async', 'op-a', 'fetch']);
    });
    expect(renderCount).toBe(2); // loading

    await act(async () => {
      h.resolvers[1]('a-done');
    });
    expect(renderCount).toBe(3); // success
  });

  test('useAsyncOperation does not re-render on unrelated user-state changes', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {}, user: { name: '' } });
    const wrapper = makeWrapper(store, { fetch: h.fn });

    const { result: dispatchHook } = renderHook(useStoreApi, { wrapper });

    let renderCount = 0;
    renderHook(
      () => {
        renderCount++;
        return useAsyncOperation('op', { clearOnUnmount: false });
      },
      { wrapper },
    );
    expect(renderCount).toBe(1);

    // Dispatch to user state — unrelated to _async, no re-render expected.
    act(() => {
      dispatchHook.current.dispatch(['action/save', ['user', 'name'], 'Alex']);
    });
    expect(renderCount).toBe(1);
  });
});

describe('useActions', () => {
  test('an empty list builds a handler that does nothing', () => {
    const store = createSimpleStore({ n: 1 });
    const { result } = renderHook(() => useActions(), { wrapper: makeWrapper(store) });
    expect(() => act(() => result.current([])({}))).not.toThrow();
    expect(store.getState()).toEqual({ n: 1 });
  });
});

describe('StoreProvider — async strategies', () => {
  test('prevent: blocks duplicate while loading; allows after completion', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { fetch: h.fn }),
    });

    act(() => {
      result.current.dispatch(['action/async-prevent', 'op', 'fetch']);
    });
    expect(h.fn).toHaveBeenCalledTimes(1);
    expect(result.current.ops.isLoading('op')).toBe(true);

    act(() => {
      result.current.dispatch(['action/async-prevent', 'op', 'fetch']);
    });
    expect(h.fn).toHaveBeenCalledTimes(1);

    await act(async () => {
      h.resolvers[0]('done');
    });
    expect(result.current.ops.isLoading('op')).toBe(false);
    expect(result.current.ops.getData('op')).toBe('done');

    act(() => {
      result.current.dispatch(['action/async-prevent', 'op', 'fetch']);
    });
    expect(h.fn).toHaveBeenCalledTimes(2);
  });

  test('cancel: aborts in-flight signal and starts a new operation', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { fetch: h.fn }),
    });

    act(() => {
      result.current.dispatch(['action/async-cancel', 'op', 'fetch', 'a']);
    });
    expect(h.signals[0].aborted).toBe(false);

    act(() => {
      result.current.dispatch(['action/async-cancel', 'op', 'fetch', 'b']);
    });
    expect(h.signals[0].aborted).toBe(true);
    expect(h.signals[1].aborted).toBe(false);
  });

  test('queue: drains in order; cancel drops the backlog', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { task: h.fn }),
    });

    act(() => {
      result.current.dispatch(['action/async-queue', 'op', 'task', 'a']);
      result.current.dispatch(['action/async-queue', 'op', 'task', 'b']);
      result.current.dispatch(['action/async-queue', 'op', 'task', 'c']);
    });
    expect(h.calls).toEqual([['a']]);

    await act(async () => {
      h.resolvers[0]('a-done');
    });
    expect(h.calls).toEqual([['a'], ['b']]);

    // Cancel mid-queue: aborts the running 'b', drops 'c'.
    act(() => {
      result.current.dispatch(['action/async-cancel', 'op', 'task', 'd']);
    });
    expect(h.calls).toEqual([['a'], ['b'], ['d']]);

    await act(async () => {
      h.resolvers[2]('d-done');
    });
    expect(h.fn).toHaveBeenCalledTimes(3);
  });

  test('debounce: coalesces rapid dispatches via fake timers', async () => {
    vi.useFakeTimers();
    const handler = vi.fn().mockResolvedValue('ok');
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { search: handler }),
    });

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
    expect(handler.mock.calls[0][0]).toBe('c');
  });

  test('action-level onSuccess writes to user state via the store', async () => {
    const handler = vi.fn().mockResolvedValue('hi');
    const store = createSimpleStore({ greeting: '', _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { fetch: handler }),
    });

    await act(async () => {
      result.current.dispatch([
        'action/async',
        'op',
        'fetch',
        { onSuccess: [['action/save', ['greeting'], 'hi!']] },
      ]);
    });
    expect(result.current.state.greeting).toBe('hi!');
    expect(result.current.ops.getData('op')).toBe('hi');
  });
});

describe('StoreProvider — _async slice in store state', () => {
  test('useAsyncOperations reads from state._async', async () => {
    const handler = vi.fn().mockResolvedValue('result');
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { fetch: handler }),
    });

    await act(async () => {
      result.current.dispatch(['action/async', 'op', 'fetch']);
    });
    expect(result.current.state._async.op.status).toBe('success');
    expect(result.current.state._async.op.data).toBe('result');
    expect(result.current.ops.getData('op')).toBe('result');
  });
});

describe('SimpleAdapter — action/reset', () => {
  test('reset with path restores the initial value at that path', () => {
    const store = createSimpleStore({ user: { name: 'Alex', age: 30 }, count: 0 });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store),
    });

    act(() => {
      result.current.dispatch(['action/save', ['user', 'name'], 'Bob']);
      result.current.dispatch(['action/save', ['count'], 42]);
    });
    expect(result.current.state.user.name).toBe('Bob');

    act(() => {
      result.current.dispatch(['action/reset', ['user', 'name']]);
    });
    expect(result.current.state.user.name).toBe('Alex');
    // Sibling state is preserved.
    expect(result.current.state.count).toBe(42);
  });

  test('reset with no path replaces the whole state with the initial', () => {
    const store = createSimpleStore({ user: { name: 'Alex' }, count: 0 });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store),
    });

    act(() => {
      result.current.dispatch(['action/save', ['user', 'name'], 'Bob']);
      result.current.dispatch(['action/save', ['count'], 99]);
    });
    expect(result.current.state).toEqual({ user: { name: 'Bob' }, count: 99 });

    act(() => {
      result.current.dispatch(['action/reset']);
    });
    expect(result.current.state).toEqual({ user: { name: 'Alex' }, count: 0 });
  });
});

describe('useAsyncOperations — clear / clearAll', () => {
  test('clear(opId) removes a single async operation entry', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { fetch: h.fn }),
    });

    act(() => {
      result.current.dispatch(['action/async', 'op-a', 'fetch']);
      result.current.dispatch(['action/async', 'op-b', 'fetch']);
    });
    await act(async () => {
      h.resolvers[0]('a');
      h.resolvers[1]('b');
    });
    expect(result.current.state._async['op-a']?.data).toBe('a');
    expect(result.current.state._async['op-b']?.data).toBe('b');

    act(() => {
      result.current.ops.clear('op-a');
    });
    expect(result.current.ops.getAsyncOp('op-a')).toBeUndefined();
    // sibling preserved
    expect(result.current.ops.getAsyncOp('op-b')?.data).toBe('b');
  });

  test('clearAll() wipes the _async slice', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { fetch: h.fn }),
    });

    act(() => {
      result.current.dispatch(['action/async', 'op-a', 'fetch']);
      result.current.dispatch(['action/async', 'op-b', 'fetch']);
    });
    await act(async () => {
      h.resolvers[0]('a');
      h.resolvers[1]('b');
    });
    expect(Object.keys(result.current.state._async).length).toBe(2);

    act(() => {
      result.current.ops.clearAll();
    });
    expect(result.current.state._async).toEqual({});
  });
});

describe('useAsyncOperation — narrowed read + auto cleanup', () => {
  test('returns spread AsyncOperation fields + derived isLoading/hasError', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const wrapper = makeWrapper(store, { fetch: h.fn });

    const { result: dispatchHook } = renderHook(useStoreApi, { wrapper });
    const { result: opHook } = renderHook(() => useAsyncOperation('op'), {
      wrapper,
    });

    expect(opHook.current.status).toBeUndefined();
    expect(opHook.current.isLoading).toBe(false);

    act(() => {
      dispatchHook.current.dispatch(['action/async', 'op', 'fetch']);
    });
    expect(opHook.current.status).toBe('loading');
    expect(opHook.current.isLoading).toBe(true);
    expect(opHook.current.hasError).toBe(false);

    await act(async () => {
      h.resolvers[0]('result-data');
    });
    expect(opHook.current.status).toBe('success');
    expect(opHook.current.isLoading).toBe(false);
    expect(opHook.current.data).toBe('result-data');
    expect(opHook.current.strategy).toBe('allow');
  });

  test('default: clears the slot when the component unmounts', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const wrapper = makeWrapper(store, { fetch: h.fn });

    const { result: dispatchHook } = renderHook(useStoreApi, { wrapper });
    const { unmount } = renderHook(() => useAsyncOperation('op'), { wrapper });

    await act(async () => {
      dispatchHook.current.dispatch(['action/async', 'op', 'fetch']);
      h.resolvers[0]('done');
    });
    expect(dispatchHook.current.state._async.op?.data).toBe('done');

    unmount();
    expect(dispatchHook.current.state._async.op).toBeUndefined();
  });

  test('clearOnUnmount: false preserves the slot for shared ops', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const wrapper = makeWrapper(store, { fetch: h.fn });

    const { result: dispatchHook } = renderHook(useStoreApi, { wrapper });
    const { unmount } = renderHook(
      () => useAsyncOperation('op', { clearOnUnmount: false }),
      { wrapper },
    );

    await act(async () => {
      dispatchHook.current.dispatch(['action/async', 'op', 'fetch']);
      h.resolvers[0]('done');
    });

    unmount();
    expect(dispatchHook.current.state._async.op?.data).toBe('done');
  });

  test('clear() method clears the slot on demand without unmounting', async () => {
    const h = deferredHandler();
    const store = createSimpleStore({ _async: {} });
    const wrapper = makeWrapper(store, { fetch: h.fn });

    const { result: dispatchHook } = renderHook(useStoreApi, { wrapper });
    const { result: opHook } = renderHook(
      () => useAsyncOperation('op', { clearOnUnmount: false }),
      { wrapper },
    );

    await act(async () => {
      dispatchHook.current.dispatch(['action/async', 'op', 'fetch']);
      h.resolvers[0]('done');
    });
    expect(opHook.current.data).toBe('done');

    act(() => {
      opHook.current.clear();
    });
    expect(opHook.current.data).toBeUndefined();
    expect(opHook.current.status).toBeUndefined();
  });
});

describe('StoreProvider — machine actions', () => {
  const trafficLight: StateMachineDefinition = {
    name: 'light',
    initialState: 'red',
    states: {
      red: { allowedTransitions: ['green'] },
      green: { allowedTransitions: ['yellow'] },
      yellow: { allowedTransitions: ['red'] },
    },
  };

  test('valid transition updates the machine mode in state', () => {
    const store = createSimpleStore({ light: { mode: 'red' }, _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [trafficLight]),
    });

    act(() => {
      result.current.dispatch(['machine/transition', 'light', 'green']);
    });
    expect(result.current.state.light.mode).toBe('green');
  });

  test('invalid transition leaves mode unchanged and writes an error', () => {
    const store = createSimpleStore({ light: { mode: 'red' }, _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [trafficLight]),
    });

    act(() => {
      // red → yellow is not allowed
      result.current.dispatch(['machine/transition', 'light', 'yellow']);
    });
    expect(result.current.state.light.mode).toBe('red');
    expect(result.current.state.light.error).toMatch(/Invalid transition/);
  });

  test('onEnter / onExit side effects fire on valid transition', () => {
    const machine: StateMachineDefinition = {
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
    const store = createSimpleStore({
      wizard: { mode: 'step1' },
      exited: false,
      entered: false,
      _async: {},
    });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });

    act(() => {
      result.current.dispatch(['machine/transition', 'wizard', 'step2']);
    });
    expect(result.current.state.wizard.mode).toBe('step2');
    expect(result.current.state.exited).toBe(true);
    expect(result.current.state.entered).toBe(true);
  });
});

describe('StoreProvider — force / retry lifecycle hooks', () => {
  // Each hook appends to `log` so tests can assert both that hooks ran and
  // their order: onExit(from) -> onEnter(to) -> inline / retry actions.
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'a',
    states: {
      a: {
        allowedTransitions: ['b'],
        onExit: [['action/push', ['log'], 'exit:a']],
      },
      b: {
        allowedTransitions: ['a'],
        onEnter: [['action/push', ['log'], 'enter:b']],
        invariants: (s) => (s.ready ? null : 'not ready'),
      },
      c: {
        allowedTransitions: [],
        onEnter: [['action/push', ['log'], 'enter:c']],
      },
    },
  };
  const init = (extra: Record<string, any> = {}) =>
    createSimpleStore<any>({ m: { mode: 'a' }, log: [], ready: false, _async: {}, ...extra });

  test('force fires onExit -> onEnter -> inline actions, in order', () => {
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch([
        'machine/force', 'm', 'c',
        ['action/push', ['log'], 'inline'],
      ]);
    });
    expect(result.current.state.m.mode).toBe('c');
    expect(result.current.state.log).toEqual(['exit:a', 'enter:c', 'inline']);
  });

  test('force bypasses invariants but still fires hooks', () => {
    const store = init(); // ready: false would block a normal a -> b
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch(['machine/force', 'm', 'b']);
    });
    expect(result.current.state.m.mode).toBe('b');
    expect(result.current.state.log).toEqual(['exit:a', 'enter:b']);
  });

  test('force to an unknown target is rejected: mode, log untouched; error written', () => {
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch([
        'machine/force', 'm', 'nope',
        ['action/push', ['log'], 'inline'],
      ]);
    });
    expect(result.current.state.m.mode).toBe('a');
    expect(result.current.state.log).toEqual([]);
    expect(result.current.state.m.error).toMatch(/Invalid target state: nope/);
  });

  test('force from an unknown current mode still enters the target (no onExit)', () => {
    const store = init({ m: { mode: 'ghost' } });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch(['machine/force', 'm', 'c']);
    });
    expect(result.current.state.m.mode).toBe('c');
    expect(result.current.state.log).toEqual(['enter:c']);
  });

  test('force into a state whose onEnter starts async runs the async', async () => {
    const asyncMachine: StateMachineDefinition = {
      name: 'm',
      initialState: 'idle',
      states: {
        idle: { allowedTransitions: [] },
        loading: {
          allowedTransitions: ['done'],
          onEnter: [['action/async', 'load', 'load', {
            onSuccess: [['machine/transition', 'm', 'done']],
          }]],
        },
        done: { allowedTransitions: [] },
      },
    };
    const store = createSimpleStore<any>({ m: { mode: 'idle' }, _async: {} });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { load: async () => 1 }, [asyncMachine]),
    });
    await act(async () => {
      result.current.dispatch(['machine/force', 'm', 'loading']);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.state._async.load.status).toBe('success');
    expect(result.current.state.m.mode).toBe('done');
  });

  test('retry: first attempt blocked fires no hooks; success fires onExit -> onEnter -> retryActions', async () => {
    vi.useFakeTimers();
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch([
        'machine/retry', 'm', 'b', 3,
        [['action/push', ['log'], 'retry']],
      ]);
    });
    expect(result.current.state.m.mode).toBe('a');
    expect(result.current.state.log).toEqual([]);

    act(() => {
      result.current.dispatch(['action/save', ['ready'], true]);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });

    expect(result.current.state.m.mode).toBe('b');
    expect(result.current.state.log).toEqual(['exit:a', 'enter:b', 'retry']);
  });

  test('retry succeeding on the first attempt fires hooks exactly once', () => {
    const store = init({ ready: true });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch(['machine/retry', 'm', 'b', 3, []]);
    });
    expect(result.current.state.m.mode).toBe('b');
    expect(result.current.state.log).toEqual(['exit:a', 'enter:b']);
  });
});

describe('StoreProvider — action/batch with nested non-sync actions', () => {
  // Local re-dispatches batch members, so nested async / machine actions run.
  // Global used to hand the whole batch to the adapter, whose reducer
  // silently dropped them. These pin parity with useLocalActions.
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'idle',
    states: {
      idle: { allowedTransitions: ['busy'] },
      busy: {
        allowedTransitions: ['idle'],
        invariants: (s) => (s.ready ? null : 'not ready'),
        onEnter: [['action/push', ['log'], 'enter:busy']],
      },
    },
  };
  const init = () =>
    createSimpleStore<any>({ m: { mode: 'idle' }, ready: false, n: 0, log: [], _async: {} });

  test('nested machine transition runs', () => {
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch(['action/batch', [
        ['action/save', ['ready'], true],
        ['machine/transition', 'm', 'busy'],
      ]]);
    });
    expect(result.current.state.m.mode).toBe('busy');
    expect(result.current.state.log).toEqual(['enter:busy']);
  });

  test('nested async runs and its onSuccess lands', async () => {
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, { load: async () => 'data' }, [machine]),
    });
    await act(async () => {
      result.current.dispatch(['action/batch', [
        ['action/increment', ['n']],
        ['action/async', 'op', 'load', { onSuccess: [['action/save', ['got'], true]] }],
      ]]);
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(result.current.state.n).toBe(1);
    expect(result.current.state._async.op.status).toBe('success');
    expect(result.current.state.got).toBe(true);
  });

  test('order is preserved: sync before a transition is visible to its invariant', () => {
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      // Transition first (blocked: not ready), then save — must NOT reorder.
      result.current.dispatch(['action/batch', [
        ['machine/transition', 'm', 'busy'],
        ['action/save', ['ready'], true],
      ]]);
    });
    expect(result.current.state.m.mode).toBe('idle');
    expect(result.current.state.m.error).toMatch(/not ready/);
    expect(result.current.state.ready).toBe(true);
  });

  test('nested batches inside a batch are flattened through dispatch', () => {
    const store = init();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    act(() => {
      result.current.dispatch(['action/batch', [
        ['action/batch', [
          ['action/save', ['ready'], true],
          ['machine/transition', 'm', 'busy'],
        ]],
        ['action/increment', ['n']],
      ]]);
    });
    expect(result.current.state.m.mode).toBe('busy');
    expect(result.current.state.n).toBe(1);
  });

  test('all-sync batch still commits as one store update (one notification)', () => {
    const store = init();
    const listener = vi.fn();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    const unsub = store.subscribe(listener);
    act(() => {
      result.current.dispatch(['action/batch', [
        ['action/increment', ['n']],
        ['action/increment', ['n']],
        ['action/push', ['log'], 'x'],
      ]]);
    });
    unsub();
    expect(result.current.state.n).toBe(2);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  test('consecutive sync members around a non-sync member are grouped', () => {
    const store = init();
    const listener = vi.fn();
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {}, [machine]),
    });
    const unsub = store.subscribe(listener);
    act(() => {
      result.current.dispatch(['action/batch', [
        ['action/increment', ['n']],
        ['action/save', ['ready'], true],
        ['machine/transition', 'm', 'busy'], // mode save + onEnter push
        ['action/increment', ['n']],
        ['action/increment', ['n']],
      ]]);
    });
    unsub();
    expect(result.current.state.n).toBe(3);
    expect(result.current.state.m.mode).toBe('busy');
    // [inc, save] -> 1, transition mode save -> 1, onEnter push -> 1, [inc, inc] -> 1
    expect(listener).toHaveBeenCalledTimes(4);
  });
});

describe('machine error lifecycle — cleared by the next successful transition', () => {
  // `m.error` is written by a rejected transition. Every successful mode
  // change (transition, transition-if success, force, sequence, retry)
  // must remove it, in the same store update as the mode save.
  const machine: StateMachineDefinition = {
    name: 'm',
    initialState: 'a',
    states: {
      a: { allowedTransitions: ['b'] },
      b: {
        allowedTransitions: ['a', 'c'],
        invariants: (s) => (s.ready ? null : 'not ready'),
      },
      c: { allowedTransitions: ['a'] },
    },
  };
  const init = (extra: Record<string, any> = {}) =>
    createSimpleStore<any>({ m: { mode: 'a' }, ready: false, _async: {}, ...extra });
  const setup = (extra?: Record<string, any>) => {
    const store = init(extra);
    const { result } = renderHook(
      () => ({ ...useStoreApi(), machine: useStateMachine('m') }),
      { wrapper: makeWrapper(store, {}, [machine]) },
    );
    return { store, result };
  };
  // Put the machine into "a, with an error" via a rejected a -> b.
  const reject = (result: any) =>
    act(() => {
      result.current.dispatch(['machine/transition', 'm', 'b']);
    });

  test('rejected transition writes the error and useStateMachine exposes it', () => {
    const { result } = setup();
    reject(result);
    expect(result.current.state.m).toEqual({ mode: 'a', error: expect.stringMatching(/not ready/) });
    expect(result.current.machine.error).toMatch(/not ready/);
  });

  test('machine/transition success removes the error key', () => {
    const { result } = setup();
    reject(result);
    act(() => {
      result.current.dispatch(['action/save', ['ready'], true]);
      result.current.dispatch(['machine/transition', 'm', 'b']);
    });
    expect(result.current.state.m.mode).toBe('b');
    expect('error' in result.current.state.m).toBe(false);
    expect(result.current.machine.error).toBeUndefined();
  });

  test('a later rejection replaces the error; it is not cleared by failure', () => {
    const { result } = setup();
    reject(result);
    act(() => {
      result.current.dispatch(['machine/transition', 'm', 'c']); // a -> c not allowed
    });
    expect(result.current.state.m.mode).toBe('a');
    expect(result.current.state.m.error).toMatch(/Invalid transition from a to c/);
  });

  test('machine/transition-if success clears; fallback leaves the error alone', () => {
    const { result } = setup();
    reject(result);
    act(() => {
      result.current.dispatch(['machine/transition-if', 'm', 'b', [], [['action/save', ['fellBack'], true]]]);
    });
    expect(result.current.state.fellBack).toBe(true);
    expect(result.current.state.m.error).toMatch(/not ready/);
    act(() => {
      result.current.dispatch(['action/save', ['ready'], true]);
      result.current.dispatch(['machine/transition-if', 'm', 'b', [], []]);
    });
    expect(result.current.state.m.mode).toBe('b');
    expect('error' in result.current.state.m).toBe(false);
  });

  test('machine/force clears the error', () => {
    const { result } = setup();
    reject(result);
    act(() => {
      result.current.dispatch(['machine/force', 'm', 'c']);
    });
    expect(result.current.state.m.mode).toBe('c');
    expect('error' in result.current.state.m).toBe(false);
  });

  test('machine/sequence clears the error', () => {
    const { result } = setup({ ready: true, m: { mode: 'a', error: 'stale' } });
    act(() => {
      result.current.dispatch(['machine/sequence', 'm', [{ mode: 'b' }, { mode: 'c' }]]);
    });
    expect(result.current.state.m.mode).toBe('c');
    expect('error' in result.current.state.m).toBe(false);
  });

  test('machine/retry success clears the error', async () => {
    vi.useFakeTimers();
    const { result } = setup();
    reject(result);
    act(() => {
      result.current.dispatch(['machine/retry', 'm', 'b', 3, []]);
    });
    act(() => {
      result.current.dispatch(['action/save', ['ready'], true]);
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1100);
    });
    expect(result.current.state.m.mode).toBe('b');
    expect('error' in result.current.state.m).toBe(false);
  });

  test('clearing happens in the same store update as the mode save', () => {
    const { store, result } = setup({ ready: true, m: { mode: 'a', error: 'stale' } });
    const listener = vi.fn();
    const unsub = store.subscribe(listener);
    act(() => {
      result.current.dispatch(['machine/transition', 'm', 'b']);
    });
    unsub();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(result.current.state.m).toEqual({ mode: 'b' });
  });

  test('no error present: plain mode save, no error key created', () => {
    const { result } = setup({ ready: true });
    act(() => {
      result.current.dispatch(['machine/transition', 'm', 'b']);
    });
    expect(result.current.state.m).toEqual({ mode: 'b' });
  });
});

describe('useStateMachine — misconfiguration warning', () => {
  test('warns once per machine name, not on every render', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createSimpleStore<any>({ solo: { mode: 'x' }, n: 0 });
    const { result, rerender } = renderHook(
      () => ({ machine: useStateMachine('solo'), ...useStoreApi() }),
      { wrapper: makeWrapper(store) }, // no stateMachines
    );
    act(() => {
      result.current.dispatch(['action/increment', ['n']]);
    });
    rerender();
    rerender();
    const hits = warn.mock.calls.filter((c) => String(c[0]).includes('useStateMachine(solo)'));
    warn.mockRestore();
    expect(hits).toHaveLength(1);
    expect(result.current.machine.currentMode).toBe('x');
    expect(result.current.machine.error).toBeUndefined();
  });
});

describe('StoreProvider — handler getState', () => {
  test('reads the store when called, including a save earlier in the same list', async () => {
    const seen: any[] = [];
    const store = createSimpleStore({ _async: {}, form: { name: '' } });
    const { result } = renderHook(useStoreApi, {
      wrapper: makeWrapper(store, {
        send: async ({ getState }: AsyncHandlerContext) => {
          seen.push(getState().form);
        },
      }),
    });

    await act(async () => {
      result.current.dispatch([
        'action/batch',
        [
          ['action/save', ['form', 'name'], 'Ada'],
          ['action/async', 'send', 'send', { strategy: 'prevent' }],
        ],
      ]);
    });
    expect(seen).toEqual([{ name: 'Ada' }]);
  });
});
