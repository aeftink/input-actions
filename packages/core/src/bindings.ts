import type React from 'react';
import type {
  Action,
  ActionBinding,
  BindingEntry,
  BindingsRecord,
  EventBindingMap,
  MachineRootedBindingEntry,
} from './types';

// Identity helper whose only purpose is type inference at the definition site.
// Returns its argument unchanged so consumers can `typeof appBindings` later if
// they want to flow exact key types through their own helpers. See ADR 0021.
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

// Resolve a single binding value to an action list, calling the factory with
// `params` when present. Centralised so StoreProvider and useLocalActions share
// the same resolution rule.
export function resolveBinding(binding: ActionBinding, params: unknown): Action[] {
  return typeof binding === 'function' ? binding(params as any) : binding;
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
export function buildBoundHandlers(
  entry: BindingEntry,
  params: unknown,
  execute: (actions: Action[], event?: React.SyntheticEvent) => void,
  currentMode?: string,
): Record<string, (event?: React.SyntheticEvent) => void> {
  const eventMap = selectEventMap(entry, currentMode);
  const handlers: Record<string, (event?: React.SyntheticEvent) => void> = {};
  for (const eventName of Object.keys(eventMap)) {
    const binding = eventMap[eventName];
    handlers[eventName] = (event) => {
      execute(resolveBinding(binding, params), event);
    };
  }
  return handlers;
}

export type {
  ActionBinding,
  BindingEntry,
  BindingsRecord,
  EventBindingMap,
  MachineRootedBindingEntry,
};
