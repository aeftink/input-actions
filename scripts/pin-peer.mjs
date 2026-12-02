#!/usr/bin/env node
// Pins a peer dependency to the floor of its supported range across the
// whole workspace through pnpm overrides, so CI can build and test the older
// major while the lockfile stays on the current one. Run
// `pnpm install --no-frozen-lockfile` afterwards. Local use:
//   node scripts/pin-peer.mjs react-18
//   git checkout pnpm-workspace.yaml pnpm-lock.yaml && pnpm install   # undo
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const FLOORS = {
  // The latest 18: React 18 users are expected to be on 18.3.
  'react-18': {
    react: '^18.3.1',
    'react-dom': '^18.3.1',
    '@types/react': '^18.3.0',
    '@types/react-dom': '^18.3.0',
  },
  // Exactly the floor of `^4.3.0`: named `createStore` in zustand/vanilla
  // first shipped in 4.3.0.
  'zustand-4': {
    zustand: '4.3.0',
  },
  // Exactly the floor of `^1.9.0`. RTK 1.9 is CommonJS only; the Redux
  // adapter reads it through a namespace import for that reason.
  'rtk-1': {
    '@reduxjs/toolkit': '1.9.0',
  },
};

const name = process.argv[2];
const pins = FLOORS[name];
if (!pins) {
  console.error(`usage: node scripts/pin-peer.mjs <${Object.keys(FLOORS).join('|')}>`);
  process.exit(1);
}

const file = new URL('../pnpm-workspace.yaml', import.meta.url);
const yaml = readFileSync(file, 'utf8');
if (/^overrides:/m.test(yaml)) {
  console.error('pnpm-workspace.yaml already has overrides; merge these by hand.');
  process.exit(1);
}
const block = Object.entries(pins)
  .map(([pkg, range]) => `  '${pkg}': '${range}'`)
  .join('\n');
writeFileSync(file, `${yaml.trimEnd()}\noverrides:\n${block}\n`);
// pnpm skips resolution when its saved workspace state matches, and that
// state doesn't cover overrides; without this, a local install keeps the
// old versions and reports "Already up to date".
rmSync(new URL('../node_modules/.pnpm-workspace-state-v1.json', import.meta.url), {
  force: true,
});
console.log(`Pinned ${name} in pnpm-workspace.yaml:\n${block}`);
