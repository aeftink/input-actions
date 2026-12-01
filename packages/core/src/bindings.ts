import type React from 'react';
import type { StateMachineValidator } from './core/fsm.js';
import type {
  Action,
  ActionBinding,
  BindingEntry,
  BindingsRecord,
  EventBindingMap,
  MachineRootedBindingEntry,
} from './types.js';

/**
 * Declare an app's bindings: ids mapped to event maps, flat or machine-rooted.
 * Returns its argument unchanged; it exists so the exact ids and events are
 * inferred, which `Register` then uses to type `useBoundActions` (ADR 0021).
 *
 * ```ts
 * export const appBindings = defineBindings({
 *   'todo.add': { onClick: [['action/push', ['todos'], 'event/arg']] },
 * });
 * ```
 */
export function defineBindings<T extends BindingsRecord>(bindings: T): T {
  return bindings;
}

// Type guard for Phase 2 machine-rooted entries. Discriminator is `machine`
// at the entry root; flat-event maps (Phase 1) have no such key.
export function isMachineRooted(
  entry: BindingEntry,
): entry is MachineRootedBindingEntry {
  return (
    typeof entry === 'object' &&
    entry !== null &&
    'machine' in entry &&
    typeof (entry as { machine?: unknown }).machine === 'string'
  );
}

/**
 * Check machine-rooted entries against the configured machines. Returns one
 * message per definite mistake: an unknown machine, or a `modes` key that
 * isn't a state of it (a typo there silently yields no handlers). Modes an
 * entry leaves uncovered without a `default` are deliberate gating, so
 * they're reported separately as `uncovered` rather than as problems.
 */
export function validateBindings(
  bindings: BindingsRecord,
  validator: StateMachineValidator | undefined,
): { problems: string[]; uncovered: string[] } {
  const problems: string[] = [];
  const uncovered: string[] = [];
  for (const [id, entry] of Object.entries(bindings)) {
    if (!isMachineRooted(entry)) continue;
    const states = validator?.getStates(entry.machine);
    if (!states) {
      problems.push(
        `binding "${id}": machine "${entry.machine}" is not a configured state machine`,
      );
      continue;
    }
    for (const mode of Object.keys(entry.modes)) {
      if (!states.includes(mode)) {
        problems.push(
          `binding "${id}": mode "${mode}" is not a state of machine "${entry.machine}". States: [${states.join(', ')}]`,
        );
      }
    }
    if (!entry.default) {
      const missing = states.filter((state) => !(state in entry.modes));
      if (missing.length > 0) {
        uncovered.push(
          `binding "${id}": no handlers in modes [${missing.join(', ')}] (no default)`,
        );
      }
    }
  }
  return { problems, uncovered };
}

/** Log `validateBindings` results: problems at warn, uncovered at debug. */
export function reportBindings(
  bindings: BindingsRecord,
  validator: StateMachineValidator | undefined,
  log: { warn: (msg: string) => void; debug: (msg: string) => void },
): void {
  const { problems, uncovered } = validateBindings(bindings, validator);
  problems.forEach((msg) => log.warn(msg));
  uncovered.forEach((msg) => log.debug(msg));
}

// Resolve a single binding value to an action list, calling the factory with
// `params` when present. Centralised so StoreProvider and useLocalActions share
// the same resolution rule.
export function resolveBinding(
  binding: ActionBinding,
  params: unknown,
  args: readonly unknown[] = [],
): Action[] {
  return typeof binding === 'function' ? binding(params as any, ...args) : binding;
}

// Select the event map for an entry. For machine-rooted entries this looks up
// `modes[currentMode]`, falling back to `default`, falling back to `{}`. For
// flat entries it returns the entry itself.
export function selectEventMap(
  entry: BindingEntry,
  currentMode: string | undefined,
): EventBindingMap {
  if (!isMachineRooted(entry)) return entry;
  if (currentMode !== undefined && entry.modes[currentMode]) {
    return entry.modes[currentMode];
  }
  return entry.default ?? {};
}

// Build a `{ eventName: handler }` map from a single bindings entry. Handlers
// route through `execute`, so event placeholders, async, and machine actions
// flow through the same dispatch path as inline calls. For machine-rooted
// entries, `currentMode` selects which mode's events are exposed.
//
// Handlers take any call arguments. The first is forwarded as the event (DOM
// placeholders read it); all of them reach factories after `params` and the
// `event/arg` placeholders, so non-DOM callbacks (`onSelect('public')`) work.
export function buildBoundHandlers(
  entry: BindingEntry,
  params: unknown,
  execute: ExecuteWithArgs,
  currentMode?: string,
): Record<string, BoundHandler> {
  const eventMap = selectEventMap(entry, currentMode);
  const handlers: Record<string, BoundHandler> = {};
  for (const eventName of Object.keys(eventMap)) {
    const binding = eventMap[eventName];
    handlers[eventName] = (...args: unknown[]) => {
      execute(
        resolveBinding(binding, params, args),
        args[0] as React.SyntheticEvent | undefined,
        args,
      );
    };
  }
  return handlers;
}

export type ExecuteWithArgs = (
  actions: Action[],
  event?: React.SyntheticEvent,
  args?: readonly unknown[],
) => void;

/** A handler built from a binding: accepts whatever its caller passes. */
export type BoundHandler = (...args: any[]) => void;

/* ---------- Typed bindings (ADR 0026) ---------- */

/**
 * Register your bindings record once to type `useBoundActions` app-wide:
 *
 * ```ts
 * declare module '@input-actions/core' {
 *   interface Register { bindings: typeof appBindings }
 * }
 * ```
 *
 * Unregistered, ids are `string`, params `unknown` and handlers loose — the
 * same as before. `getBoundActions` from `useLocalActions` infers from the
 * record it's given and needs no registration.
 * @beta Experimental. The typed bindings registry (ADR 0026) is new; its shape may change before 1.0.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface Register {}

/** @beta Experimental. The typed bindings registry (ADR 0026) is new; its shape may change before 1.0. */
export type RegisteredBindings = Register extends { bindings: infer B extends BindingsRecord }
  ? B
  : BindingsRecord;

// The event maps an entry can expose: itself if flat, every mode plus
// `default` if machine-rooted.
type EventMapsOf<E> = E extends { machine: string; modes: infer M }
  ? M[keyof M] | (E extends { default: infer D } ? D : never)
  : E;
type KeysOf<U> = U extends unknown ? keyof U & string : never;
type ValueAt<U, K> = U extends unknown ? (K extends keyof U ? U[K] : never) : never;

type FactoryParams<B> = B extends (params: infer P, ...args: any[]) => any
  ? unknown extends P
    ? never // `() => …` or `(p: any) => …`: takes no meaningful params
    : P
  : never;
type UnionToIntersection<U> = (U extends unknown ? (x: U) => void : never) extends (
  x: infer I,
) => void
  ? I
  : never;

/** Params an entry's factories need: required if any factory takes them. */
export type BindingParams<E> = [FactoryParams<ValueAt<EventMapsOf<E>, KeysOf<EventMapsOf<E>>>>] extends [never]
  ? [params?: undefined]
  : [params: UnionToIntersection<FactoryParams<ValueAt<EventMapsOf<E>, KeysOf<EventMapsOf<E>>>>>];

type HandlerFor<B> = B extends (params: any, ...args: infer A) => any
  ? (...args: A) => void
  : BoundHandler;

/**
 * Handlers for an entry. Flat entries expose every event; machine-rooted
 * entries expose an event only in some modes, so each is optional.
 */
export type BoundHandlers<E> = E extends { machine: string; modes: any }
  ? { [K in KeysOf<EventMapsOf<E>>]?: HandlerFor<ValueAt<EventMapsOf<E>, K>> }
  : { [K in keyof E & string]: HandlerFor<E[K]> };

// Loose: the default `BindingsRecord`, or an empty record (`{}` passed to
// useLocalActions) — nothing to check ids against.
type IsLoose<B> = string extends keyof B ? true : [keyof B] extends [never] ? true : false;
type IsUnion<T, U = T> = T extends unknown ? ([U] extends [T] ? false : true) : never;

/** `(id, params?) => handlers`, typed against `B` unless `B` is the loose default. */
export type BoundActionsFn<B extends BindingsRecord> = IsLoose<B> extends true
  ? (id: string, params?: unknown) => Record<string, BoundHandler>
  : <Id extends keyof B & string>(
      id: Id,
      // An unknown id makes TS fall back to the union of every id; keep
      // params optional then so the error lands on `id`, not on arity.
      ...params: true extends IsUnion<Id> ? [params?: unknown] : BindingParams<B[Id]>
    ) => BoundHandlers<B[Id]>;


export type {
  ActionBinding,
  BindingEntry,
  BindingsRecord,
  EventBindingMap,
  MachineRootedBindingEntry,
};
