/**
 * Pure validation predicates. No state, no React, no input-actions. Pure
 * functions of strings to booleans — easy to unit-test in isolation.
 *
 * YYYY-MM-DD is chosen because it sorts lexicographically in string form,
 * making range comparison a `>` away.
 */

export function isValidDateFormat(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** End strictly after start. */
export function isAfter(from: string, to: string): boolean {
  return to > from;
}

/** Both ends valid AND end strictly after start. */
export function isValidRange(from: string, to: string): boolean {
  return isValidDateFormat(from) && isValidDateFormat(to) && isAfter(from, to);
}
