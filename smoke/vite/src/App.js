import { createElement as h } from 'react';
import { createSimpleStore, StoreProvider, useDispatch, useStore } from '@input-actions/core';
import { formatCountdown } from '@input-actions/timers';

function Counter() {
  const count = useStore((s) => s.count);
  const dispatch = useDispatch();
  return h('button', { onClick: () => dispatch(['action/increment', ['count']]) },
    `count: ${count} ${formatCountdown(65_000)}`);
}

export function App() {
  return h(StoreProvider, { store: createSimpleStore({ count: 0 }) }, h(Counter));
}
