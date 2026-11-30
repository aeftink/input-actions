'use client';
import { createElement as h, useState } from 'react';
import { StoreProvider, useDispatch, useStore } from '@input-actions/core';
import { createReduxStoreSync } from '@input-actions/redux';
import { formatCountdown } from '@input-actions/timers';

function Button() {
  const count = useStore((s) => s.count);
  const dispatch = useDispatch();
  return h('button', { onClick: () => dispatch(['action/increment', ['count']]) },
    `count: ${count} ${formatCountdown(65_000)}`);
}

export function Counter() {
  const [store] = useState(() => createReduxStoreSync({ count: 0, _async: {} }));
  return h(StoreProvider, { store }, h(Button));
}
