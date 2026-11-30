#!/usr/bin/env node
// Loads every publishable package's built entry point in plain Node, with no
// bundler. Bundlers hide format mistakes (a missing `.js` extension, a bare
// CommonJS named import), so this is the check that catches them. Also fails
// if a compiled test file ends up in dist/.
//
// Run after `pnpm build`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(fileURLToPath(import.meta.url), '..', '..', 'packages');
const failures = [];

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

for (const name of readdirSync(root).sort()) {
  const dir = join(root, name);
  let pkg;
  try {
    pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  } catch {
    continue;
  }
  if (pkg.private) continue;

  const fail = (msg) => failures.push(`${pkg.name}: ${msg}`);

  if (pkg.type !== 'module') fail('package.json needs "type": "module"');
  const entries = Object.entries(pkg.exports ?? {}).filter(([key]) => key !== './package.json');
  if (!(pkg.exports?.['.']?.import ?? pkg.exports?.['.']?.default)) {
    fail('exports["."] has no import entry');
    continue;
  }
  for (const [key, target] of entries) {
    if (typeof target !== 'object' || !(target.import ?? target.default)) fail(`exports["${key}"] has no import entry`);
    else if (target.require) fail(`exports["${key}"] has a require entry; the packages are ESM only`);
  }

  const tests = walk(join(dir, 'dist')).filter((f) => /\.test(-d)?\.|\.bench\./.test(f));
  if (tests.length) fail(`dist ships test files: ${tests.map((f) => f.slice(dir.length + 1)).join(', ')}`);

  for (const [key, target] of entries) {
    const file = target?.import ?? target?.default;
    if (!file) continue;
    try {
      const mod = await import(pathToFileURL(join(dir, file)).href);
      const count = Object.keys(mod).length;
      if (count === 0) fail(`exports["${key}"] has no exports`);
      else console.log(`ok  ${join(pkg.name, key)} (${count} exports)`);
    } catch (err) {
      fail(`exports["${key}"] import failed: ${err.message.split('\n')[0]}`);
    }
  }
}

if (failures.length) {
  console.error(`\n${failures.join('\n')}`);
  process.exit(1);
}
