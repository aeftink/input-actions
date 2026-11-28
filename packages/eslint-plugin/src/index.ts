import { ESLintUtils, TSESTree } from '@typescript-eslint/utils';
import ts from 'typescript';

/**
 * valid-paths — verifies input-actions tuple paths against the app's state
 * type at lint time.
 *
 * Actions are data (`['action/save', ['users', id, 'name'], v]`), which makes
 * them statically checkable the same way GraphQL documents are checkable
 * against a schema. This rule walks each path segment through the TypeScript
 * checker starting from a configured root state type:
 *
 *   - literal segment  → property must exist (or an index signature absorbs it)
 *   - dynamic segment  → its *type* is used: a union of string literals forks
 *                        the walk per literal; otherwise the current type must
 *                        have an index signature (Record / array)
 *   - terminal type    → value-slot assignability for save/push/remove, per-key
 *                        existence + assignability for merge, boolean-ness for
 *                        toggle and number-ness for increment/decrement
 *
 * Both tuple literals and calls to core's helpers (`save(path, v)`, ...)
 * imported from `@input-actions/core` are checked.
 *
 * Paths that can't be statically seen (spread elements, a variable holding the
 * whole path array) are skipped silently — verify what's verifiable.
 *
 * Why a lint rule rather than a generic `Action<State>` type: cost scales with
 * the paths actually written, not with the size of the state type. See
 * decisions/0024-path-checking-via-lint-rule.md.
 */

const PATH_ACTIONS = new Set([
  'action/save',
  'action/toggle',
  'action/increment',
  'action/decrement',
  'action/push',
  'action/remove',
  'action/delete',
  'action/merge',
  'action/reset',
]);

// `@input-actions/core` helper exports -> the tuple verb they build. Helpers
// take `(path, value?)`, the same shape as tuple slots 1 and 2.
const HELPER_ACTIONS: Record<string, string> = {
  save: 'action/save',
  toggle: 'action/toggle',
  increment: 'action/increment',
  decrement: 'action/decrement',
  push: 'action/push',
  remove: 'action/remove',
  del: 'action/delete',
  merge: 'action/merge',
  reset: 'action/reset',
};

/**
 * Does `fileName` end with `typeFile` on a path-segment boundary? Plain
 * `endsWith` would let `lib/types.ts` match `otherlib/types.ts`.
 */
export function matchesTypeFile(fileName: string, typeFile: string): boolean {
  const norm = (p: string) => p.replace(/\\/g, '/');
  const file = norm(fileName);
  const want = norm(typeFile).replace(/^\.\//, '');
  if (!want) return false;
  return file === want || file.endsWith(`/${want}`);
}

type Options = [{ stateType: string; typeFile: string }];
type MessageIds =
  | 'badSegment'
  | 'noIndexSignature'
  | 'badValue'
  | 'badElement'
  | 'notToggleable'
  | 'notNumeric'
  | 'stateTypeNotFound';

const validPaths = ESLintUtils.RuleCreator.withoutDocs<Options, MessageIds>({
  meta: {
    type: 'problem',
    docs: {
      description:
        'Verify that input-actions tuple paths exist on the state type and value slots are assignable',
    },
    schema: [
      {
        type: 'object',
        properties: {
          stateType: { type: 'string' },
          typeFile: { type: 'string' },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      badSegment:
        "Path segment '{{segment}}' does not exist on type '{{type}}' (at {{path}})",
      noIndexSignature:
        "Dynamic path segment, but type '{{type}}' has no index signature (at {{path}})",
      badValue:
        "Value of type '{{valueType}}' is not assignable to '{{pathType}}' at path {{path}}",
      badElement:
        "Pushed/removed item of type '{{valueType}}' is not assignable to element type '{{pathType}}' at path {{path}}",
      notToggleable:
        "action/toggle targets '{{type}}' at {{path}} — expected a boolean",
      notNumeric:
        "action/{{verb}} targets '{{type}}' at {{path}} — expected a number",
      stateTypeNotFound:
        "Configured state type '{{stateType}}' not found in any project file matching '{{typeFile}}'",
    },
  },
  defaultOptions: [{ stateType: 'AppState', typeFile: '' }],
  create(context, [options]) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();

    // Resolved lazily on the first action tuple; null = lookup failed.
    let rootType: ts.Type | null | undefined;
    let reportedMissingType = false;
    const reported = new Set<string>();

    function resolveRootType(): ts.Type | null {
      const file = services.program
        .getSourceFiles()
        .find(
          (f) => !f.isDeclarationFile && matchesTypeFile(f.fileName, options.typeFile),
        );
      if (!file) return null;
      const moduleSym = checker.getSymbolAtLocation(file);
      if (!moduleSym) return null;
      const exportSym = checker
        .getExportsOfModule(moduleSym)
        .find((s) => s.name === options.stateType);
      if (!exportSym) return null;
      return checker.getDeclaredTypeOfSymbol(exportSym);
    }

    function report(
      node: TSESTree.Node,
      messageId: MessageIds,
      data: Record<string, string>,
    ): void {
      const key = `${node.range[0]}:${messageId}`;
      if (reported.has(key)) return;
      reported.add(key);
      context.report({ node, messageId, data });
    }

    const isOpaque = (t: ts.Type): boolean =>
      !!(t.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown));

    const typeName = (t: ts.Type): string => {
      const s = checker.typeToString(t);
      return s.length > 100 ? `${s.slice(0, 97)}...` : s;
    };

    /** Static string value of a segment node, or null if dynamic. */
    function staticSegment(node: TSESTree.Node): string | null {
      let n = node;
      while (n.type === 'TSAsExpression' || n.type === 'TSSatisfiesExpression')
        n = n.expression;
      if (n.type === 'Literal' && typeof n.value === 'string') return n.value;
      if (n.type === 'TemplateLiteral' && n.expressions.length === 0)
        return n.quasis[0]?.value.cooked ?? null;
      return null;
    }

    /** All-string-literal constituents of a type, or null. */
    function stringLiteralsOf(t: ts.Type): string[] | null {
      const bare = checker.getNonNullableType(t);
      if (bare.isStringLiteral()) return [bare.value];
      if (bare.isUnion()) {
        const out: string[] = [];
        for (const m of bare.types) {
          if (m.isStringLiteral()) out.push(m.value);
          else return null;
        }
        return out;
      }
      return null;
    }

    function indexTypeOf(t: ts.Type, key?: string): ts.Type | undefined {
      const stringIdx = checker.getIndexTypeOfType(t, ts.IndexKind.String);
      if (stringIdx) return stringIdx;
      if (key === undefined || /^\d+$/.test(key)) {
        return checker.getIndexTypeOfType(t, ts.IndexKind.Number);
      }
      return undefined;
    }

    function lookupLiteral(
      t: ts.Type,
      seg: string,
      loc: ts.Node,
    ): ts.Type | undefined {
      const prop = checker.getPropertyOfType(t, seg);
      if (prop) return checker.getTypeOfSymbolAtLocation(prop, loc);
      return indexTypeOf(t, seg);
    }

    /**
     * Walk path segments from `current`. Returns the set of possible terminal
     * types, or null when an error was reported / the path is unverifiable.
     */
    function walk(
      current: ts.Type,
      segs: (TSESTree.Expression | TSESTree.SpreadElement | null)[],
      i: number,
      walked: string[],
    ): ts.Type[] | null {
      if (i >= segs.length) return [current];

      const segNode = segs[i];
      // Spread / hole — can't see through it; skip the whole tuple silently.
      if (!segNode || segNode.type === 'SpreadElement') return null;

      const bare = checker.getNonNullableType(current);
      if (isOpaque(bare)) return [bare]; // any/unknown absorbs the rest

      const tsLoc = services.esTreeNodeToTSNodeMap.get(segNode);
      const pathSoFar = walked.length ? walked.join('.') : '<root>';

      const literal = staticSegment(segNode);
      if (literal !== null) {
        const next = lookupLiteral(bare, literal, tsLoc);
        if (!next) {
          report(segNode, 'badSegment', {
            segment: literal,
            type: typeName(bare),
            path: pathSoFar,
          });
          return null;
        }
        return walk(next, segs, i + 1, [...walked, literal]);
      }

      // Dynamic segment: prefer its literal-union type (Record<FeedTab, ...>
      // style), fall back to index signatures (Record<string, ...> / arrays).
      const segType = checker.getTypeAtLocation(tsLoc);
      const literals = stringLiteralsOf(segType);
      if (literals) {
        const terminals: ts.Type[] = [];
        for (const lit of literals) {
          const next = lookupLiteral(bare, lit, tsLoc);
          if (!next) {
            report(segNode, 'badSegment', {
              segment: lit,
              type: typeName(bare),
              path: pathSoFar,
            });
            return null;
          }
          const sub = walk(next, segs, i + 1, [...walked, lit]);
          if (sub === null) return null;
          terminals.push(...sub);
        }
        return terminals;
      }

      const idx = indexTypeOf(bare);
      if (!idx) {
        report(segNode, 'noIndexSignature', {
          type: typeName(bare),
          path: pathSoFar,
        });
        return null;
      }
      return walk(idx, segs, i + 1, [...walked, '<dynamic>']);
    }

    function isEventPlaceholder(node: TSESTree.Node): boolean {
      return (
        node.type === 'Literal' &&
        typeof node.value === 'string' &&
        node.value.startsWith('event/')
      );
    }

    function checkAssignable(
      valueNode: TSESTree.Node,
      targets: ts.Type[],
      pathStr: string,
      messageId: 'badValue' | 'badElement',
    ): void {
      if (isEventPlaceholder(valueNode)) return;
      const assignable = (
        checker as unknown as {
          isTypeAssignableTo?: (a: ts.Type, b: ts.Type) => boolean;
        }
      ).isTypeAssignableTo;
      if (typeof assignable !== 'function') return; // TS < 5.4

      const valType = checker.getTypeAtLocation(
        services.esTreeNodeToTSNodeMap.get(valueNode),
      );
      if (isOpaque(valType)) return;

      for (const target of targets) {
        if (isOpaque(target)) continue;
        if (!assignable.call(checker, valType, target)) {
          report(valueNode, messageId, {
            valueType: typeName(valType),
            pathType: typeName(target),
            path: pathStr,
          });
          return;
        }
      }
    }

    const boolish = (t: ts.Type): boolean =>
      isOpaque(t) ||
      !!(t.flags & ts.TypeFlags.BooleanLike) ||
      (t.isUnion() && t.types.some(boolish));
    const numberish = (t: ts.Type): boolean =>
      isOpaque(t) ||
      !!(t.flags & ts.TypeFlags.NumberLike) ||
      (t.isUnion() && t.types.some(numberish));

    /**
     * Shared check for one action: walk the path, then apply the per-verb
     * terminal check. `pathArg` must be an inline array literal; anything
     * else (variable, call result) is unverifiable and skipped.
     */
    function checkAction(
      reportNode: TSESTree.Node,
      actionType: string,
      pathArg: TSESTree.Node | null | undefined,
      valueArg: TSESTree.Node | null | undefined,
    ): void {
      if (!PATH_ACTIONS.has(actionType)) return;
      if (!pathArg || pathArg.type !== 'ArrayExpression') return;

      if (rootType === undefined) rootType = resolveRootType();
      if (rootType === null) {
        if (!reportedMissingType) {
          reportedMissingType = true;
          report(reportNode, 'stateTypeNotFound', {
            stateType: options.stateType,
            typeFile: options.typeFile,
          });
        }
        return;
      }

      const terminals = walk(rootType, pathArg.elements, 0, []);
      if (terminals === null) return;

      const pathStr =
        pathArg.elements
          .map((e) =>
            e ? (staticSegment(e as TSESTree.Expression) ?? '<dynamic>') : '?',
          )
          .join('.') || '<root>';

      const value =
        valueArg && valueArg.type !== 'SpreadElement' ? valueArg : undefined;

      switch (actionType) {
        case 'action/save':
          if (value) checkAssignable(value, terminals, pathStr, 'badValue');
          break;
        case 'action/push':
        case 'action/remove': {
          if (!value) break;
          const elementTypes = terminals
            .map((t) => indexTypeOf(checker.getNonNullableType(t)))
            .filter((t): t is ts.Type => t !== undefined);
          if (elementTypes.length === 0) break;
          checkAssignable(value, elementTypes, pathStr, 'badElement');
          break;
        }
        case 'action/merge':
          if (value && value.type === 'ObjectExpression') {
            checkMergeObject(value, terminals, pathStr);
          }
          break;
        case 'action/toggle':
          for (const t of terminals) {
            if (!boolish(checker.getNonNullableType(t))) {
              report(pathArg, 'notToggleable', { type: typeName(t), path: pathStr });
              break;
            }
          }
          break;
        case 'action/increment':
        case 'action/decrement':
          for (const t of terminals) {
            if (!numberish(checker.getNonNullableType(t))) {
              report(pathArg, 'notNumeric', {
                verb: actionType.slice('action/'.length),
                type: typeName(t),
                path: pathStr,
              });
              break;
            }
          }
          break;
        default:
          break; // delete/reset: existence check only
      }
    }

    /**
     * `merge` is a partial write: every literal key must exist on the target
     * and its value must be assignable to that property. Spread members and
     * computed keys are skipped — verify what's verifiable.
     */
    function checkMergeObject(
      obj: TSESTree.ObjectExpression,
      terminals: ts.Type[],
      pathStr: string,
    ): void {
      for (const target of terminals) {
        const bare = checker.getNonNullableType(target);
        if (isOpaque(bare)) continue;
        for (const prop of obj.properties) {
          if (prop.type !== 'Property' || prop.computed) continue;
          const key =
            prop.key.type === 'Identifier'
              ? prop.key.name
              : prop.key.type === 'Literal'
                ? String(prop.key.value)
                : null;
          if (key === null) continue;
          const tsLoc = services.esTreeNodeToTSNodeMap.get(prop.key);
          const propType = lookupLiteral(bare, key, tsLoc);
          if (!propType) {
            report(prop.key, 'badSegment', {
              segment: key,
              type: typeName(bare),
              path: pathStr,
            });
            continue;
          }
          checkAssignable(prop.value, [propType], `${pathStr}.${key}`, 'badValue');
        }
      }
    }

    // Local names bound to `@input-actions/core` action helpers, so
    // `save(['draft', 'amount'], v)` is checked like the tuple it builds.
    // Only named imports from core count — an unrelated `save()` is ignored.
    const helperNames = new Map<string, string>();

    return {
      ImportDeclaration(node): void {
        if (node.source.value !== '@input-actions/core') return;
        for (const spec of node.specifiers) {
          if (spec.type !== 'ImportSpecifier') continue;
          const imported =
            spec.imported.type === 'Identifier'
              ? spec.imported.name
              : String(spec.imported.value);
          const actionType = HELPER_ACTIONS[imported];
          if (actionType) helperNames.set(spec.local.name, actionType);
        }
      },

      CallExpression(node): void {
        if (node.callee.type !== 'Identifier') return;
        const actionType = helperNames.get(node.callee.name);
        if (!actionType) return;
        const [pathArg, valueArg] = node.arguments;
        checkAction(node, actionType, pathArg, valueArg);
      },

      ArrayExpression(node): void {
        const [head, pathArg, valueArg] = node.elements;
        if (!head || head.type !== 'Literal' || typeof head.value !== 'string')
          return;
        checkAction(node, head.value, pathArg, valueArg);
      },
    };
  },
});

const plugin = {
  meta: {
    name: '@input-actions/eslint-plugin',
    version: '0.0.0',
  },
  rules: {
    'valid-paths': validPaths,
  },
};

export default plugin;
