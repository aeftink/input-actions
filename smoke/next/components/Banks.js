'use client';
import { createElement as h } from 'react';
import { useStore } from '@input-actions/core';

export function Banks() {
  const user = useStore((s) => s.user);
  const banks = useStore((s) => s.banks);
  return h('ul', { 'data-user': user },
    Object.values(banks).map((b) => h('li', { key: b.id }, `bank: ${b.name}`)));
}
