// Both routers prerendered the pages with the store's initial state.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('.next/server/app/index.html', 'utf8');
assert.match(app, /server: 2/);
assert.match(app, /count: <!-- -->0<!-- --> <!-- -->1:05|count: 0 1:05/);
const pages = readFileSync('.next/server/pages/legacy.html', 'utf8');
assert.match(pages, /count: <!-- -->0<!-- --> <!-- -->1:05|count: 0 1:05/);
console.log('next: ok');
