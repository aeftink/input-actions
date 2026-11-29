import path from 'node:path';
import { RuleTester } from '@typescript-eslint/rule-tester';
import * as vitest from 'vitest';
import plugin, { matchesTypeFile } from '../src/index';

RuleTester.afterAll = vitest.afterAll;
RuleTester.describe = vitest.describe;
RuleTester.it = vitest.it;
RuleTester.itOnly = vitest.it.only;

const fixtures = path.join(__dirname, 'fixtures');
const rule = plugin.rules['valid-paths'];

const ruleTester = new RuleTester({
  languageOptions: {
    parserOptions: {
      project: './tsconfig.json',
      tsconfigRootDir: fixtures,
    },
  },
});

const options = [{ stateType: 'AppState', typeFile: 'state.ts' }] as const;
// Relative to tsconfigRootDir — RuleTester resolves it against that root.
const filename = 'file.ts';

// Prelude shared by every case: dynamic segment sources of known types.
const pre = `
declare const id: string;
declare const tab: 'public' | 'contacts';
declare const badTab: 'public' | 'nope';
declare const n: number;
declare const anyKey: any;
`;

const valid = (code: string, opts: readonly unknown[] = options) => ({
  code: pre + code,
  filename,
  options: opts as typeof options,
});
const invalid = (
  code: string,
  messageId: string,
  opts: readonly unknown[] = options,
) => ({
  code: pre + code,
  filename,
  options: opts as typeof options,
  errors: [{ messageId: messageId as never }],
});

ruleTester.run('valid-paths', rule, {
  valid: [
    // Existence + value assignability on plain paths.
    valid(`const a = ['action/save', ['title'], 'x'];`),
    valid(`const a = ['action/save', ['draft', 'amount'], '12'];`),
    valid(`const a = ['action/save', ['draft', 'note'], undefined];`),
    valid(`const a = ['action/save', ['draft', 'completedId'], null];`),
    valid(`const a = ['action/save', ['mode'], 'review'];`),
    // Record<string, T>: any string segment, then walk into T.
    valid(`const a = ['action/save', ['users', id, 'name'], 'Sam'];`),
    valid(`const a = ['action/save', ['users', 'literal-id', 'age'], 3];`),
    // Record<Union, T> with a union-typed dynamic segment forks per literal.
    valid(`const a = ['action/save', ['order', tab], ['x']];`),
    valid(`const a = ['action/save', ['order', 'public'], []];`),
    // Arrays: numeric literal and number-typed segments.
    valid(`const a = ['action/save', ['items', '0', 'qty'], 2];`),
    valid(`const a = ['action/save', ['items', String(n), 'qty'], 2];`),
    // Verb-specific terminal checks.
    valid(`const a = ['action/toggle', ['flag']];`),
    valid(`const a = ['action/toggle', ['users', id, 'admin']];`),
    valid(`const a = ['action/increment', ['count']];`),
    valid(`const a = ['action/decrement', ['items', '0', 'qty'], 2];`),
    valid(`const a = ['action/push', ['tags'], 'z'];`),
    valid(`const a = ['action/remove', ['order', tab], 'x'];`),
    valid(`const a = ['action/delete', ['users', id]];`),
    valid(`const a = ['action/reset', ['draft']];`),
    valid(`const a = ['action/reset'];`),
    valid(`const a = ['action/merge', ['draft'], { amount: '1', note: 'n' }];`),
    valid(`const a = ['action/merge', ['users', id], { age: 4 }];`),
    // Event placeholders resolve at dispatch time — never type-checked.
    valid(`const a = ['action/save', ['count'], 'event/target.value'];`),
    // Callback-arg placeholders (ADR 0026) resolve at runtime too.
    valid(`const a = ['action/save', ['count'], 'event/arg'];`),
    valid(`const a = ['action/save', ['count'], 'event/arg.1'];`),
    // any absorbs the rest of the walk.
    valid(`const a = ['action/save', ['loose', 'anything', 'deep'], 1];`),
    // Unverifiable shapes are skipped silently.
    valid(`const p = ['nope']; const a = ['action/save', p, 1];`),
    valid(`const p = ['nope']; const a = ['action/save', [...p], 1];`),
    valid(`const a = ['action/merge', ['draft'], { ...{ bogus: 1 } }];`),
    // Non-path actions and non-action arrays are ignored.
    valid(`const a = ['machine/transition', 'm', 'bogus'];`),
    valid(`const a = ['action/async', 'op', 'handler'];`),
    valid(`const a = ['not-an-action', ['nope'], 1];`),
    valid(`const a = [1, 2, 3];`),
    // Nested action lists (onSuccess) are walked like any other tuple.
    valid(`const a = ['action/async', 'op', 'h', { onSuccess: [['action/save', ['title'], 'ok']] }];`),
    // Core helpers are checked; same-named local functions are not.
    valid(`import { save, toggle, merge } from '@input-actions/core';
           const a = [save(['title'], 'x'), toggle(['flag']), merge(['draft'], { amount: '1' })];`),
    valid(`import { save as s } from '@input-actions/core'; const a = s(['draft', 'amount'], '1');`),
    valid(`const save = (p: string[], v: unknown) => [p, v]; const a = save(['nope'], 1);`),
    valid(`import { save } from 'some-other-lib'; const a = save(['nope'], 1);`),
    // typeFile matches on a path-segment boundary (otherstate.ts has no `count`
    // but must not be picked; state.ts must be).
    valid(`const a = ['action/save', ['count'], 1];`, [{ stateType: 'AppState', typeFile: './state.ts' }]),
  ],
  invalid: [
    invalid(`const a = ['action/save', ['titel'], 'x'];`, 'badSegment'),
    invalid(`const a = ['action/save', ['draft', 'amont'], '1'];`, 'badSegment'),
    invalid(`const a = ['action/save', ['users', id, 'naem'], 'x'];`, 'badSegment'),
    invalid(`const a = ['action/save', ['order', 'nope'], []];`, 'badSegment'),
    invalid(`const a = ['action/save', ['order', badTab], []];`, 'badSegment'),
    invalid(`const a = ['action/delete', ['draft', 'nope']];`, 'badSegment'),
    invalid(`const a = ['action/reset', ['nope']];`, 'badSegment'),
    // Dynamic segment into an object without an index signature.
    invalid(`const a = ['action/save', ['draft', String(n)], 'x'];`, 'noIndexSignature'),
    invalid(`const a = ['action/save', ['draft', anyKey], 'x'];`, 'noIndexSignature'),
    // Value slots.
    invalid(`const a = ['action/save', ['draft', 'amount'], 5];`, 'badValue'),
    invalid(`const a = ['action/save', ['mode'], 'bogus'];`, 'badValue'),
    invalid(`const a = ['action/save', ['users', id, 'age'], 'old'];`, 'badValue'),
    invalid(`const a = ['action/save', ['order', tab], [1]];`, 'badValue'),
    invalid(`const a = ['action/push', ['tags'], 3];`, 'badElement'),
    invalid(`const a = ['action/remove', ['items'], 'x'];`, 'badElement'),
    // Verb/type mismatches.
    invalid(`const a = ['action/toggle', ['title']];`, 'notToggleable'),
    invalid(`const a = ['action/increment', ['title']];`, 'notNumeric'),
    invalid(`const a = ['action/decrement', ['draft', 'amount']];`, 'notNumeric'),
    // merge: unknown key, wrong value type.
    invalid(`const a = ['action/merge', ['draft'], { amont: '1' }];`, 'badSegment'),
    invalid(`const a = ['action/merge', ['users', id], { age: 'x' }];`, 'badValue'),
    // Nested in onSuccess.
    invalid(`const a = ['action/async', 'op', 'h', { onSuccess: [['action/save', ['titel'], 'ok']] }];`, 'badSegment'),
    // Helpers.
    invalid(`import { save } from '@input-actions/core'; const a = save(['titel'], 'x');`, 'badSegment'),
    invalid(`import { save as s } from '@input-actions/core'; const a = s(['draft', 'amount'], 5);`, 'badValue'),
    invalid(`import { toggle } from '@input-actions/core'; const a = toggle(['count']);`, 'notToggleable'),
    invalid(`import { increment } from '@input-actions/core'; const a = increment(['flag']);`, 'notNumeric'),
    invalid(`import { push } from '@input-actions/core'; const a = push(['tags'], 1);`, 'badElement'),
    invalid(`import { del } from '@input-actions/core'; const a = del(['nope']);`, 'badSegment'),
    invalid(`import { merge } from '@input-actions/core'; const a = merge(['draft'], { bogus: 1 });`, 'badSegment'),
    // Misconfiguration surfaces once, not per tuple.
    {
      code: pre + `const a = ['action/save', ['title'], 'x']; const b = ['action/save', ['count'], 1];`,
      filename,
      options: [{ stateType: 'Missing', typeFile: 'state.ts' }],
      errors: [{ messageId: 'stateTypeNotFound' }],
    },
    // Boundary match: `state.ts` must not resolve to `otherstate.ts`'s type,
    // and a bogus file must not fall back to anything.
    {
      code: pre + `const a = ['action/save', ['count'], 1];`,
      filename,
      options: [{ stateType: 'AppState', typeFile: 'otherstate.ts' }],
      errors: [{ messageId: 'badSegment' }],
    },
    {
      code: pre + `const a = ['action/save', ['count'], 1];`,
      filename,
      options: [{ stateType: 'AppState', typeFile: 'tate.ts' }],
      errors: [{ messageId: 'stateTypeNotFound' }],
    },
  ],
});

vitest.describe('matchesTypeFile', () => {
  vitest.it.each([
    ['/repo/lib/types.ts', 'lib/types.ts', true],
    ['/repo/lib/types.ts', './lib/types.ts', true],
    ['/repo/otherlib/types.ts', 'lib/types.ts', false],
    ['/repo/lib/mytypes.ts', 'types.ts', false],
    ['C:\\repo\\lib\\types.ts', 'lib/types.ts', true],
    ['/repo/lib/types.ts', '', false],
  ])('%s vs %s -> %s', (file, want, expected) => {
    vitest.expect(matchesTypeFile(file, want)).toBe(expected);
  });
});
