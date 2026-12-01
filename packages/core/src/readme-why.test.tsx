// The "Why" section of packages/core/README.md shows the code between the
// snippet markers below. This test runs it, so the README can't drift into
// something that doesn't work. Change both together.
import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import {
  StoreProvider, createSimpleStore, defineBindings, useBoundActions, useStore,
} from './index.js';
import type { StateMachineDefinition } from './index.js';

// ---- snippet start ----
const orderMachine: StateMachineDefinition = {
  name: 'order',
  initialState: 'editing',
  states: {
    editing: { allowedTransitions: ['submitting'] },
    submitting: {
      allowedTransitions: ['confirmed', 'failed'],
      // Entering the mode starts the request. Its outcome picks the next mode.
      onEnter: [['action/async', 'placeOrder', 'placeOrder', {
        onSuccess: [['machine/transition', 'order', 'confirmed']],
        onError: [['machine/transition', 'order', 'failed']],
      }]],
    },
    failed: { allowedTransitions: ['submitting', 'editing'] },
    confirmed: { allowedTransitions: [] },
  },
};

// What each control does depends on the mode, and it's all declared here.
const bindings = defineBindings({
  'order.controls': {
    machine: 'order',
    modes: {
      editing: { onSubmit: [['machine/transition', 'order', 'submitting']] },
      // `submitting` has no entry, so no buttons while the request is in flight.
      failed: {
        onRetry: [['machine/transition', 'order', 'submitting']],
        onEdit: [['machine/transition', 'order', 'editing']],
      },
      confirmed: { onNewOrder: [['action/reset']] },
    },
  },
});

function OrderControls() {
  const on = useBoundActions('order.controls');
  return (
    <>
      {on.onSubmit && <button onClick={on.onSubmit}>Place order</button>}
      {on.onRetry && <button onClick={on.onRetry}>Try again</button>}
      {on.onEdit && <button onClick={on.onEdit}>Edit order</button>}
      {on.onNewOrder && <button onClick={on.onNewOrder}>New order</button>}
    </>
  );
}
// ---- snippet end ----

function Mode() {
  return <p data-testid="mode">{useStore<any, string>((s) => s.order.mode)}</p>;
}

describe('README why: machine-rooted bindings', () => {
  it('walks editing -> submitting -> failed -> submitting -> confirmed -> reset', async () => {
    let attempts = 0;
    let settle!: (ok: boolean) => void;
    const placeOrder = () => new Promise((res, rej) => {
      attempts++;
      settle = (ok) => (ok ? res({ id: 'o1' }) : rej(new Error('declined')));
    });
    const store = createSimpleStore({ order: { mode: 'editing' }, _async: {} });
    render(
      <StoreProvider store={store} stateMachines={[orderMachine]} bindings={bindings} asyncHandlers={{ placeOrder }}>
        <OrderControls />
        <Mode />
      </StoreProvider>,
    );
    const mode = () => screen.getByTestId('mode').textContent;
    const buttons = () => screen.queryAllByRole('button').map((b) => b.textContent);

    expect(buttons()).toEqual(['Place order']);
    await act(async () => { fireEvent.click(screen.getByText('Place order')); });
    expect(mode()).toBe('submitting');
    expect(buttons()).toEqual([]);
    expect(attempts).toBe(1);

    await act(async () => { settle(false); });
    expect(mode()).toBe('failed');
    expect(buttons()).toEqual(['Try again', 'Edit order']);

    await act(async () => { fireEvent.click(screen.getByText('Try again')); });
    expect(mode()).toBe('submitting');
    expect(attempts).toBe(2);
    await act(async () => { settle(true); });
    expect(mode()).toBe('confirmed');
    expect(buttons()).toEqual(['New order']);

    await act(async () => { fireEvent.click(screen.getByText('New order')); });
    expect(mode()).toBe('editing');
    expect(buttons()).toEqual(['Place order']);
  });
});
