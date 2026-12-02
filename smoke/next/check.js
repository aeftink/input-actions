// Both routers prerendered the pages with the store's initial state.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('.next/server/app/index.html', 'utf8');
assert.match(app, /server: 2/);
assert.match(app, /count: <!-- -->0<!-- --> <!-- -->1:05|count: 0 1:05/);
const pages = readFileSync('.next/server/pages/legacy.html', 'utf8');
assert.match(pages, /count: <!-- -->0<!-- --> <!-- -->1:05|count: 0 1:05/);
// A server layout rendered the client provider, and a server page rendered
// HydrateStore with actions built by core's helpers on the server: the
// seeded data is in the HTML.
const hydrate = readFileSync('.next/server/app/hydrate.html', 'utf8');
assert.match(hydrate, /data-user="walter"/);
assert.match(hydrate, /bank: <!-- -->First Server Bank|bank: First Server Bank/);
assert.match(hydrate, /bank: <!-- -->Second Server Bank|bank: Second Server Bank/);
console.log('next: ok');
