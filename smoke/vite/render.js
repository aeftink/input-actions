// The SSR build leaves node_modules external, so Node loads the packages
// natively here, the way a Vite SSR server would.
import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './dist-ssr/App.js';

const html = renderToString(h(App));
assert.match(html, /count: 0 1:05/);
console.log('vite: ok');
