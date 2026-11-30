import { useRef } from 'react';
import { shallowEqual } from '../utils/shallowEqual.js';

/**
 * Returns the previous value while the new one is shallow-equal to it, so a
 * fresh inline object or array (`{ id }`, `[machineA]`, a `= {}` default)
 * doesn't invalidate memos keyed on it every render. Safe to call during
 * render: a render React discards can only replace the kept value with an
 * equal one.
 */
export function useShallowStable<T>(value: T): T {
  const ref = useRef(value);
  if (!shallowEqual(ref.current, value)) ref.current = value;
  return ref.current;
}
