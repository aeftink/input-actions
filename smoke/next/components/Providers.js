'use client';
// The guide's pattern: the store is created in a client component of your
// own, per request, and a server layout renders it with serializable props.
import { createElement as h, useState } from 'react';
import { StoreProvider, createSimpleStore } from '@input-actions/core';

export function Providers({ initialData, children }) {
  const [store] = useState(() => createSimpleStore({ ...initialData, banks: {} }));
  return h(StoreProvider, { store }, children);
}
