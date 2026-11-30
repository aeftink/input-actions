#!/usr/bin/env node
// publint and attw on the packed tarballs, so they see what npm would ship.
// attw uses the esm-only profile: CommonJS resolution is out of scope
// (ADR 0028). Run after `pnpm build`.
import { spawnSync } from 'node:child_process';
import { packAll, repoRoot } from './pack.mjs';

const { tarballs } = packAll();
const failed = [];

for (const [name, tarball] of tarballs) {
  for (const [tool, args] of [
    ['publint', ['exec', 'publint', 'run', tarball, '--strict']],
    ['attw', ['exec', 'attw', tarball, '--profile', 'esm-only', '--format', 'ascii']],
  ]) {
    const r = spawnSync('pnpm', args, { cwd: repoRoot, encoding: 'utf8' });
    if (r.status === 0) {
      console.log(`ok    ${tool.padEnd(7)} ${name}`);
    } else {
      console.log(`FAIL  ${tool.padEnd(7)} ${name}\n${r.stdout}${r.stderr}`);
      failed.push(`${tool} ${name}`);
    }
  }
}

if (failed.length) {
  console.error(`\nFailed: ${failed.join(', ')}`);
  process.exit(1);
}
