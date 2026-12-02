#!/usr/bin/env node
// Pins every workspace package to one React major through pnpm overrides, so
// CI can build and test on the floor of the `react` peer range while the
// lockfile stays on the current major. Run `pnpm install --no-frozen-lockfile`
// afterwards. Local use: `node scripts/use-react.mjs 18`, then
// `git checkout pnpm-workspace.yaml pnpm-lock.yaml && pnpm install` to undo.
import { readFileSync, writeFileSync } from 'node:fs';

const VERSIONS = {
  18: {
    react: '^18.3.1',
    'react-dom': '^18.3.1',
    '@types/react': '^18.3.0',
    '@types/react-dom': '^18.3.0',
  },
};

const major = process.argv[2];
const pins = VERSIONS[major];
if (!pins) {
  console.error(`usage: node scripts/use-react.mjs <${Object.keys(VERSIONS).join('|')}>`);
  process.exit(1);
}

const file = new URL('../pnpm-workspace.yaml', import.meta.url);
const yaml = readFileSync(file, 'utf8');
if (/^overrides:/m.test(yaml)) {
  console.error('pnpm-workspace.yaml already has overrides; merge these by hand.');
  process.exit(1);
}
const block = Object.entries(pins)
  .map(([name, range]) => `  '${name}': '${range}'`)
  .join('\n');
writeFileSync(file, `${yaml.trimEnd()}\noverrides:\n${block}\n`);
console.log(`Pinned React ${major} in pnpm-workspace.yaml:\n${block}`);
