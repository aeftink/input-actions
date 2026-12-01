// The public API of every published entry point, as checked-in reports in
// api/ (ADR 0031). Run after `pnpm build`.
//
//   node scripts/api-report.mjs           fail if any report is out of date
//   node scripts/api-report.mjs --update  rewrite the reports
//
// One report per `exports` entry, so a change to `@input-actions/core/adapter`
// shows up separately from the root.
import { Extractor, ExtractorConfig, ExtractorLogLevel } from '@microsoft/api-extractor';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repoRoot } from './pack.mjs';

const update = process.argv.includes('--update');
const reportFolder = join(repoRoot, 'api');
const tempFolder = mkdtempSync(join(tmpdir(), 'input-actions-api-'));
mkdirSync(reportFolder, { recursive: true });

const entries = [];
for (const dir of readdirSync(join(repoRoot, 'packages')).sort()) {
  const packageFolder = join(repoRoot, 'packages', dir);
  const pkgPath = join(packageFolder, 'package.json');
  if (!existsSync(pkgPath)) continue;
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
  if (pkg.private) continue;
  for (const [subpath, target] of Object.entries(pkg.exports ?? {})) {
    if (typeof target !== 'object' || !target.types) continue;
    const suffix = subpath === '.' ? '' : `-${subpath.slice(2).replaceAll('/', '-')}`;
    entries.push({
      name: `${pkg.name}${subpath.slice(1)}`,
      packageFolder,
      packageJsonFullPath: pkgPath,
      types: join(packageFolder, target.types),
      reportFileName: `${dir}${suffix}.api.md`,
    });
  }
}

let failed = 0;
for (const entry of entries) {
  const config = ExtractorConfig.prepare({
    configObjectFullPath: join(entry.packageFolder, 'api-extractor.json'),
    packageJsonFullPath: entry.packageJsonFullPath,
    configObject: {
      projectFolder: entry.packageFolder,
      mainEntryPointFilePath: entry.types,
      compiler: { tsconfigFilePath: join(entry.packageFolder, 'tsconfig.json') },
      apiReport: {
        enabled: true,
        reportFileName: entry.reportFileName,
        reportFolder,
        reportTempFolder: tempFolder,
      },
      docModel: { enabled: false },
      dtsRollup: { enabled: false },
      tsdocMetadata: { enabled: false },
      messages: {
        compilerMessageReporting: { default: { logLevel: 'warning' } },
        extractorMessageReporting: {
          default: { logLevel: 'warning' },
          // Types the entry uses but doesn't export appear in the report as
          // non-exported; that's visible enough without failing the run.
          'ae-forgotten-export': { logLevel: 'none' },
          'ae-missing-release-tag': { logLevel: 'none' },
          // The report marks these "(undocumented)"; documenting every export
          // is tracked there rather than as console noise.
          'ae-undocumented': { logLevel: 'none' },
          // A stable API may opt into an experimental one on purpose:
          // useBoundActions is public, its typed registry (Register) is @beta.
          'ae-incompatible-release-tags': { logLevel: 'none' },
        },
        tsdocMessageReporting: { default: { logLevel: 'none' } },
      },
    },
  });

  const result = Extractor.invoke(config, {
    localBuild: update,
    showVerboseMessages: false,
    messageCallback: (message) => {
      // The report diff is printed below; skip api-extractor's own notice.
      if (message.messageId === 'console-api-report-changed') message.logLevel = ExtractorLogLevel.None;
    },
  });

  const status = result.apiReportChanged
    ? update ? 'updated' : 'CHANGED'
    : 'ok';
  console.log(`${status.padEnd(8)} ${entry.name}  (api/${entry.reportFileName})`);
  // Outside --update, api-extractor counts any warning as failure; only real
  // errors and report changes should fail the check.
  if (result.errorCount > 0 || (result.apiReportChanged && !update)) failed++;
}

if (failed && !update) {
  console.error(
    `\n${failed} API report(s) out of date. If the change is intended, run ` +
      '`pnpm api:update` and commit api/. Reviewers check that diff (ADR 0031).',
  );
  process.exit(1);
}
if (failed) process.exit(1);
