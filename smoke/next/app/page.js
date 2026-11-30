// A server component. Importing core's pure helpers here, and rendering a
// client component that uses its hooks, both have to work.
import { createElement as h } from 'react';
import { applyAction } from '@input-actions/core';
import { Counter } from '../components/Counter.js';

export default function Page() {
  const { n } = applyAction({ n: 1 }, ['action/increment', ['n']]);
  return h('main', null, h('p', null, `server: ${n}`), h(Counter));
}
