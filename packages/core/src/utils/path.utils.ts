// Clone an object or array while preserving its kind. Plain spread into an
// object literal turns arrays into numeric-keyed objects, which breaks any
// subsequent .map / .filter / .length use.
function cloneNode(node: any): any {
  if (Array.isArray(node)) return [...node];
  return { ...node };
}

/**
 * Set a value at a nested path in an object (immutably). Preserves array-ness
 * of intermediate nodes — `setValueAtPath(state, ['items', '0', 'qty'], 2)`
 * keeps `items` as an array, not an object with key "0".
 *
 * Writing the value already there (`Object.is`, key present) returns `obj`
 * itself. Cloning the path anyway would hand every ancestor a new reference,
 * so object selectors (`s => s.user`) would re-render for a write that
 * changed nothing; adapters skip the commit when the reference is unchanged.
 */
export function setValueAtPath<T>(obj: T, path: string[], value: any): T {
  if (path.length === 0) return value;
  if (isSameAtPath(obj, path, value)) return obj;

  const newObj = cloneNode(obj);
  let current = newObj;

  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i];
    if (current[key] == null) {
      // Auto-create. If the next path segment is a numeric string, the user
      // is descending into an array index — create one. Otherwise an object.
      current[key] = /^\d+$/.test(path[i + 1]) ? [] : {};
    }
    current[key] = cloneNode(current[key]);
    current = current[key];
  }

  current[path[path.length - 1]] = value;
  return newObj;
}

function isSameAtPath(obj: any, path: string[], value: any): boolean {
  const parent = getValueAtPath(obj, path.slice(0, -1));
  if (parent === null || typeof parent !== 'object') return false;
  const key = path[path.length - 1];
  return key in parent && Object.is(parent[key], value);
}

/**
 * Get a value at a nested path in an object
 */
export function getValueAtPath(obj: any, path: string[]): any {
  return path.reduce((current, key) => current?.[key], obj);
}

/**
 * Get the initial value at a path from the initial state
 */
export function getInitialValueAtPath(initialState: any, path: string[]): any {
  return getValueAtPath(initialState, path);
}

/**
 * Check if a path exists in an object
 */
export function hasPath(obj: any, path: string[]): boolean {
  try {
    return getValueAtPath(obj, path) !== undefined;
  } catch {
    return false;
  }
}

/**
 * Delete a value at a path (immutably). Preserves array-ness of intermediate
 * nodes; on arrays the final key is spliced rather than deleted.
 */
export function deleteAtPath<T>(obj: T, path: string[]): T {
  if (path.length === 0) return obj;
  // Nothing to delete -> same reference (see setValueAtPath).
  const parent = getValueAtPath(obj, path.slice(0, -1));
  if (parent === null || typeof parent !== 'object') return obj;
  const lastKey = path[path.length - 1];
  if (Array.isArray(parent)) {
    const idx = Number(lastKey);
    if (!(Number.isInteger(idx) && idx >= 0 && idx < parent.length)) return obj;
  } else if (!(lastKey in parent)) {
    return obj;
  }

  const newObj = cloneNode(obj);
  let current = newObj;

  // Navigate to parent
  for (let i = 0; i < path.length - 1; i++) {
    if (current[path[i]] == null) return obj; // Path doesn't exist
    current[path[i]] = cloneNode(current[path[i]]);
    current = current[path[i]];
  }

  // Delete the final key. For arrays, splice (otherwise the slot becomes a
  // hole and downstream array operations get weird). For objects, drop the key.
  const finalKey = path[path.length - 1];
  if (Array.isArray(current)) {
    const idx = Number(finalKey);
    if (Number.isInteger(idx) && idx >= 0 && idx < current.length) {
      current.splice(idx, 1);
    }
  } else if (finalKey in current) {
    delete current[finalKey];
  }

  return newObj;
}
