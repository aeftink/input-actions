// Writes a standalone copy of every example to <out>/<example>, for the
// `stackblitz` branch the docs' "Open in StackBlitz" links point at.
// StackBlitz installs with npm, which can't resolve `workspace:` ranges, so
// each one becomes the exact version in that package's package.json. Run it
// from a release commit so the example code matches what's on npm.
//
//   node scripts/stackblitz-examples.mjs <out>
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { repoRoot } from './pack.mjs';

const out = process.argv[2];
if (!out) {
  console.error('usage: node scripts/stackblitz-examples.mjs <out>');
  process.exit(1);
}
const outDir = resolve(out);
if (existsSync(outDir) && readdirSync(outDir).some((f) => f !== '.git')) {
  console.error(`${outDir} is not empty`);
  process.exit(1);
}

const versions = new Map();
for (const name of readdirSync(join(repoRoot, 'packages'))) {
  const file = join(repoRoot, 'packages', name, 'package.json');
  if (!existsSync(file)) continue;
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  if (!pkg.private) versions.set(pkg.name, pkg.version);
}

// Tracked files only, so node_modules, dist and generated files stay out.
const tracked = execFileSync('git', ['ls-files', '-z', 'examples'], {
  cwd: repoRoot,
  encoding: 'utf8',
})
  .split('\0')
  .filter(Boolean);

const examples = new Set();
for (const file of tracked) {
  const rel = relative('examples', file);
  examples.add(rel.split('/')[0]);
  const dest = join(outDir, rel);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(repoRoot, file), dest);
}

for (const example of examples) {
  const file = join(outDir, example, 'package.json');
  const pkg = JSON.parse(readFileSync(file, 'utf8'));
  for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
    for (const [dep, range] of Object.entries(pkg[field] ?? {})) {
      if (!range.startsWith('workspace:')) continue;
      const version = versions.get(dep);
      if (!version) throw new Error(`${example}: no published package for ${dep}`);
      pkg[field][dep] = version;
    }
  }
  writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');
}

const core = versions.get('@input-actions/core');
writeFileSync(
  join(outDir, 'README.md'),
  `# input-actions examples (generated)

Standalone copies of [\`examples/\`](https://github.com/aeftink/input-actions/tree/main/examples)
at version ${core}, installable with npm. The release workflow regenerates
this branch on every publish; don't edit it by hand.

Each directory opens in StackBlitz at
\`https://stackblitz.com/github/aeftink/input-actions/tree/stackblitz/<example>\`.
`,
);

console.log(`wrote ${examples.size} examples at ${core} to ${outDir}`);
