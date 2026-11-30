// Shared by lint-packages.mjs and smoke.mjs: `pnpm pack` every publishable
// package into one directory. pnpm rewrites `workspace:` ranges on the way,
// so the tarballs are exactly what npm would get. Run after `pnpm build`.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = resolve(fileURLToPath(import.meta.url), '..', '..');

/** Returns { dir, tarballs: Map<packageName, absolutePath> }. */
export function packAll() {
  const dir = mkdtempSync(join(tmpdir(), 'input-actions-pack-'));
  const tarballs = new Map();
  const packagesDir = join(repoRoot, 'packages');
  for (const name of readdirSync(packagesDir).sort()) {
    let pkg;
    try {
      pkg = JSON.parse(readFileSync(join(packagesDir, name, 'package.json'), 'utf8'));
    } catch {
      continue;
    }
    if (pkg.private) continue;
    const before = new Set(readdirSync(dir));
    execFileSync('pnpm', ['pack', '--pack-destination', dir], {
      cwd: join(packagesDir, name),
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const file = readdirSync(dir).find((f) => !before.has(f));
    tarballs.set(pkg.name, join(dir, file));
  }
  return { dir, tarballs };
}
