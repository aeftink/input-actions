/**
 * Set a value at a nested path in an object (immutably)
 */
export function setValueAtPath<T>(obj: T, path: string[], value: any): T {
  if (path.length === 0) return value;

  const newObj = { ...obj } as any;
  let current = newObj;

  for (let i = 0; i < path.length - 1; i++) {
    if (!current[path[i]]) {
      current[path[i]] = {};
    }
    current[path[i]] = { ...current[path[i]] };
    current = current[path[i]];
  }

  current[path[path.length - 1]] = value;
  return newObj;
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
 * Delete a value at a path (immutably)
 */
export function deleteAtPath<T>(obj: T, path: string[]): T {
  if (path.length === 0) return obj;

  const newObj = { ...obj } as any;
  let current = newObj;

  // Navigate to parent
  for (let i = 0; i < path.length - 1; i++) {
    if (!current[path[i]]) return obj; // Path doesn't exist
    current[path[i]] = { ...current[path[i]] };
    current = current[path[i]];
  }

  // Delete the final key
  const finalKey = path[path.length - 1];
  if (finalKey in current) {
    const { [finalKey]: removed, ...rest } = current;
    Object.assign(current, rest);
  }

  return newObj;
}
