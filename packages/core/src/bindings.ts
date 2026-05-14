import type React from 'react';
import type { Action, ActionBinding, BindingEntry, BindingsRecord } from './types';

// Identity helper whose only purpose is type inference at the definition site.
// Returns its argument unchanged so consumers can `typeof appBindings` later if
// they want to flow exact key types through their own helpers. See ADR 0021.
export function defineBindings<T extends BindingsRecord>(bindings: T): T {
  return bindings;
}

// Resolve a single binding value to an action list, calling the factory with
// `params` when present. Centralised so StoreProvider and useLocalActions share
// the same resolution rule.
export function resolveBinding(binding: ActionBinding, params: unknown): Action[] {
  return typeof binding === 'function' ? binding(params as any) : binding;
}

// Build a `{ eventName: handler }` map from a single bindings entry. Handlers
// route through `execute`, so event placeholders, async, and machine actions
// flow through the same dispatch path as inline calls.
export function buildBoundHandlers(
  entry: BindingEntry,
  params: unknown,
  execute: (actions: Action[], event?: React.SyntheticEvent) => void,
): Record<string, (event?: React.SyntheticEvent) => void> {
  const handlers: Record<string, (event?: React.SyntheticEvent) => void> = {};
  for (const eventName of Object.keys(entry)) {
    const binding = entry[eventName];
    handlers[eventName] = (event) => {
      execute(resolveBinding(binding, params), event);
    };
  }
  return handlers;
}

export type { ActionBinding, BindingEntry, BindingsRecord };
