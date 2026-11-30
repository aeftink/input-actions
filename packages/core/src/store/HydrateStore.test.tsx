import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { StoreProvider, useStore } from './StoreProvider.js';
import { createSimpleStore } from './adapters/SimpleAdapter.js';
import { HydrateStore } from './HydrateStore.js';

type S = { users: Record<string, { id: string; name: string }>; counter: number };

function makeStore(): ReturnType<typeof createSimpleStore<S>> {
  return createSimpleStore<S>({ users: {}, counter: 0 });
}

describe('HydrateStore', () => {
  test('dispatches actions synchronously before children render', () => {
    const store = makeStore();
    let seenAtChildRender: S | null = null;

    function Child() {
      seenAtChildRender = useStore<S>();
      return null;
    }

    render(
      <StoreProvider store={store}>
        <HydrateStore actions={[
          ['action/save', ['users', 'u-1'], { id: 'u-1', name: 'Walter' }],
          ['action/save', ['counter'], 42],
        ]}>
          <Child />
        </HydrateStore>
      </StoreProvider>,
    );

    // The child saw the hydrated state on its FIRST render — no useEffect tick.
    expect(seenAtChildRender).not.toBeNull();
    expect(seenAtChildRender!.users['u-1']).toEqual({ id: 'u-1', name: 'Walter' });
    expect(seenAtChildRender!.counter).toBe(42);
  });

  test('does not re-dispatch when the parent re-renders', () => {
    const store = makeStore();
    let dispatches = 0;
    const originalDispatch = store.dispatch;
    store.dispatch = (a: any) => {
      dispatches++;
      return originalDispatch(a);
    };

    function Wrapper({ tick }: { tick: number }) {
      return (
        <HydrateStore actions={[
          ['action/save', ['counter'], 1],
        ]}>
          <div data-testid="tick">{tick}</div>
        </HydrateStore>
      );
    }

    const { rerender } = render(
      <StoreProvider store={store}>
        <Wrapper tick={0} />
      </StoreProvider>,
    );
    const after1 = dispatches;
    rerender(
      <StoreProvider store={store}>
        <Wrapper tick={1} />
      </StoreProvider>,
    );
    rerender(
      <StoreProvider store={store}>
        <Wrapper tick={2} />
      </StoreProvider>,
    );

    expect(dispatches).toBe(after1);
  });

  test('produces the same state under StrictMode (idempotent dispatches)', () => {
    // StrictMode dev-only double-mounts. Refs reset, so dispatch may fire
    // twice — that's fine because `action/save` is idempotent. The
    // contract is "state lands correctly," not "dispatch count == 1."
    const store = makeStore();

    render(
      <React.StrictMode>
        <StoreProvider store={store}>
          <HydrateStore actions={[
            ['action/save', ['counter'], 7],
            ['action/save', ['users', 'u-1'], { id: 'u-1', name: 'Skyler' }],
          ]}>
            <div />
          </HydrateStore>
        </StoreProvider>
      </React.StrictMode>,
    );

    expect(store.getState().counter).toBe(7);
    expect(store.getState().users['u-1']).toEqual({ id: 'u-1', name: 'Skyler' });
  });

  test('renders children unchanged (no extra wrapper element)', () => {
    const store = makeStore();
    const { container } = render(
      <StoreProvider store={store}>
        <HydrateStore actions={[]}>
          <span data-testid="payload">hi</span>
        </HydrateStore>
      </StoreProvider>,
    );
    // The fragment passes through; the span is a direct child of the root container.
    expect(container.firstElementChild?.tagName).toBe('SPAN');
  });

  test('handles an empty actions list (no-op)', () => {
    const store = makeStore();
    expect(() =>
      render(
        <StoreProvider store={store}>
          <HydrateStore actions={[]}>
            <div />
          </HydrateStore>
        </StoreProvider>,
      ),
    ).not.toThrow();
    expect(store.getState()).toEqual({ users: {}, counter: 0 });
  });
});
