/**
 * Shallow equality for `useStore` selectors that build a new object or array
 * on every call (`s => ({ a: s.a, b: s.b })`, `s => s.items.filter(...)`).
 * Equal when both are `Object.is`, or both are arrays / plain objects with
 * the same length or keys and `Object.is`-equal entries. One level deep only.
 *
 * ```ts
 * const { name, age } = useStore((s) => ({ name: s.user.name, age: s.user.age }), shallowEqual);
 * ```
 */
export function shallowEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const bArr = b as unknown[];
    return a.length === bArr.length && a.every((v, i) => Object.is(v, bArr[i]));
  }
  // Different prototypes (Date vs object, Map vs object, ...) aren't
  // comparable key-by-key.
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  const aKeys = Object.keys(a);
  const bObj = b as Record<string, unknown>;
  if (aKeys.length !== Object.keys(bObj).length) return false;
  return aKeys.every(
    (k) =>
      Object.prototype.hasOwnProperty.call(bObj, k) &&
      Object.is((a as Record<string, unknown>)[k], bObj[k]),
  );
}
