// Path-typing cost benchmark behind ADR 0024.
//
// Emits examples/RWA/lib/zz-bench.ts in one of three variants, then you
// measure with tsc. Delete the generated file afterwards.
//
//   cd examples/RWA
//   node ../../packages/eslint-plugin/bench/gen-path-typing-bench.mjs union 300 big > lib/zz-bench.ts
//   npx tsc --noEmit --incremental false --extendedDiagnostics -p . | grep -E 'Instantiations|Check time'
//   rm lib/zz-bench.ts
//
// For the lint side, generate the `baseline` variant and run
//   TIMING=1 npx eslint --rule '{"input-actions/valid-paths":["error",{"stateType":"Big","typeFile":"lib/zz-bench.ts"}]}' lib/zz-bench.ts
// (stateType AppState / typeFile lib/types.ts for the `app` state).
//
// Usage: node gen-path-typing-bench.mjs <baseline|walk|union> <N> <app|big>
// Emits a TS file with N `action/save` tuples checked three ways:
//   baseline — today's untyped `Action[]`
//   walk     — per-call generic helper that walks only the written path
//   union    — `Action` made generic: every path of S enumerated into a union
const [variant, nStr, stateKind] = process.argv.slice(2);
const N = Number(nStr);
const big = stateKind === 'big';
const S = big ? 'Big' : 'AppState';

const samples = [
  [`'draft', 'amount'`, `'12'`],
  [`'draft', 'mode'`, `'review'`],
  [`'search', 'query'`, `'q'`],
  [`'search', 'results'`, `['a']`],
  [`'users', id, 'firstName'`, `'x'`],
  [`'transactions', id, 'likedByMe'`, `true`],
  [`'bankForm', 'routing'`, `'1'`],
  [`'offer', 'expiresAt'`, `null`],
  [`'commentDraft'`, `''`],
  [`'draft', 'completedId'`, `null`],
];

const prefix = big ? `'s3', ` : '';
const rows = [];
for (let i = 0; i < N; i++) {
  const [p, v] = samples[i % samples.length];
  rows.push(
    variant === 'walk'
      ? `  save([${prefix}${p}], ${v}),`
      : `  ['action/save', [${prefix}${p}], ${v}],`,
  );
}

const types = {
  baseline: '',
  walk: `
type Walk<T, P> = P extends readonly [infer H, ...infer R]
  ? NonNullable<T> extends readonly (infer E)[] ? Walk<E, R>
  : H extends keyof NonNullable<T> ? Walk<NonNullable<T>[H], R>
  : string extends keyof NonNullable<T> ? Walk<NonNullable<T>[string & keyof NonNullable<T>], R>
  : { __invalidSegment: H }
  : T;
const saveFor = <St,>() => <const P extends readonly string[]>(path: P, value: Walk<St, P>): Action =>
  ['action/save', [...path], value] as Action;
const save = saveFor<${S}>();
`,
  union: `
type Prim = string | number | boolean | bigint | symbol | null | undefined | Function | Date;
type Prev = [never, 0, 1, 2, 3, 4, 5, 6];
type Paths<T, D extends number = 6> = [D] extends [never] ? never
  : T extends Prim ? never
  : T extends readonly (infer E)[] ? [\`\${number}\`] | [\`\${number}\`, ...Paths<E, Prev[D]>]
  : { [K in keyof T & string]-?: [K] | [K, ...Paths<NonNullable<T[K]>, Prev[D]>] }[keyof T & string];
type PathValue<T, P> = P extends [infer H, ...infer R]
  ? NonNullable<T> extends readonly (infer E)[] ? PathValue<E, R>
  : H extends keyof NonNullable<T> ? PathValue<NonNullable<T>[H], R> : never
  : T;
type TypedSave<St> = Paths<St> extends infer P ? P extends string[] ? ['action/save', P, PathValue<St, P>] : never : never;
`,
}[variant];

const decl = variant === 'union' ? `TypedSave<${S}>[]` : 'Action[]';

console.log(`import type { Action } from '@input-actions/core';
import type { AppState } from './types';
declare const id: string;
export interface Big { s0: AppState; s1: AppState; s2: AppState; s3: AppState; s4: AppState; s5: AppState; s6: AppState; s7: AppState; s8: AppState; s9: AppState }
${types}
export const bench: ${decl} = [
${rows.join('\n')}
];
export type _unused = [Action, AppState, Big];
`);
