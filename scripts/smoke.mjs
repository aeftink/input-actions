#!/usr/bin/env node
// Installs the packed tarballs with npm into each consumer in smoke/, outside
// the workspace, and runs its `test` script. This is how a user gets the
// packages: no workspace links, no monorepo transforms. Run after `pnpm build`.
//
//   node scripts/smoke.mjs            # every consumer
//   node scripts/smoke.mjs vite next  # just these
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packAll, repoRoot } from './pack.mjs';

const smokeDir = join(repoRoot, 'smoke');
const wanted = process.argv.slice(2);
const fixtures = readdirSync(smokeDir).filter((f) => !wanted.length || wanted.includes(f));
const { tarballs } = packAll();
const work = mkdtempSync(join(tmpdir(), 'input-actions-smoke-'));
const results = [];

const run = (cmd, args, cwd) =>
  spawnSync(cmd, args, { cwd, stdio: 'inherit', env: { ...process.env, CI: 'true' } }).status === 0;

for (const name of fixtures) {
  const dir = join(work, name);
  cpSync(join(smokeDir, name), dir, { recursive: true });

  // "pack" in a dependency range means "the tarball built from this repo".
  const pkgPath = join(dir, 'package.json');
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  for (const field of ['dependencies', 'devDependencies']) {
    for (const [dep, range] of Object.entries(pkg[field] ?? {})) {
      if (range !== 'pack') continue;
      if (!tarballs.has(dep)) throw new Error(`${name}: no tarball for ${dep}`);
      pkg[field][dep] = `file:${tarballs.get(dep)}`;
    }
  }
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));

  console.log(`\n=== ${name}`);
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  if (pkg.smoke?.maxNodeMajor && nodeMajor > pkg.smoke.maxNodeMajor) {
    console.log(`skipped on Node ${nodeMajor} (needs <= ${pkg.smoke.maxNodeMajor}): ${pkg.smoke.reason}`);
    results.push([name, 'skip']);
    continue;
  }
  const ok =
    run('npm', ['install', '--no-audit', '--no-fund', '--loglevel=error'], dir) &&
    run('npm', ['test'], dir);
  results.push([name, ok]);
}

console.log('\nSmoke results:');
for (const [name, ok] of results) console.log(`${ok === 'skip' ? 'skip' : ok ? 'ok  ' : 'FAIL'}  ${name}`);
if (results.some(([, ok]) => ok === false)) process.exit(1);
