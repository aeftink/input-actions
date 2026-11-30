import { Action, AsyncConcurrencyStrategy } from '../types.js';

/**
 * Action helper functions for common patterns
 */

// Basic actions
export const save = (path: string[], value: any): Action =>
  ['action/save', path, value];

export const toggle = (path: string[]): Action =>
  ['action/toggle', path];

export const increment = (path: string[], amount = 1): Action =>
  ['action/increment', path, amount];

export const decrement = (path: string[], amount = 1): Action =>
  ['action/decrement', path, amount];

export const reset = (path?: string[]): Action =>
  ['action/reset', path];

export const merge = (path: string[], obj: Record<string, any>): Action =>
  ['action/merge', path, obj];

export const push = (path: string[], item: any): Action =>
  ['action/push', path, item];

export const remove = (path: string[], item: any): Action =>
  ['action/remove', path, item];

// Delete the slot at `path` entirely. For object keys this does
// `delete obj[key]`; for numeric array indices it splices the element.
// Use when absence of the key matters (`save(path, undefined)` leaves it).
export const del = (path: string[]): Action => ['action/delete', path];

export const batch = (actions: Action[]): Action =>
  ['action/batch', actions];

// Event actions
export const preventDefault = (): Action =>
  ['action/event', 'event/preventDefault'];

export const stopPropagation = (): Action =>
  ['action/event', 'event/stopPropagation'];

// Async actions
export const asyncAction = (
  operationId: string,
  handler: string,
  strategy: AsyncConcurrencyStrategy = 'allow',
  ...args: any[]
): Action => ['action/async', operationId, handler, strategy, ...args];

export const asyncPrevent = (
  operationId: string,
  handler: string,
  ...args: any[]
): Action => ['action/async-prevent', operationId, handler, ...args];

export const asyncCancel = (
  operationId: string,
  handler: string,
  ...args: any[]
): Action => ['action/async-cancel', operationId, handler, ...args];

export const asyncDebounce = (
  operationId: string,
  handler: string,
  delay: number,
  ...args: any[]
): Action => ['action/async-debounce', operationId, handler, delay, ...args];

export const asyncQueue = (
  operationId: string,
  handler: string,
  ...args: any[]
): Action => ['action/async-queue', operationId, handler, ...args];

// Common event-driven actions
export const saveInput = (path: string[]): Action =>
  save(path, 'event/target.value');

export const saveCheckbox = (path: string[]): Action =>
  save(path, 'event/target.checked');

export const saveFiles = (path: string[]): Action =>
  save(path, 'event/target.files');

// Form-specific helpers
export const validateOnBlur = (
  operationId: string,
  handler: string,
  fieldPath: string[]
): Action[] => [
  save([...fieldPath, 'validating'], true),
  asyncAction(operationId, handler, 'prevent', 'event/target.value')
];

export const submitForm = (
  operationId: string,
  handler: string,
  formData: any
): Action[] => [
  preventDefault(), // ✅ Now using the correct action
  asyncPrevent(operationId, handler, formData)
];

export const autoSave = (
  operationId: string,
  handler: string,
  delay = 1000,
  fieldPath: string[]
): Action[] => [
  saveInput(fieldPath),
  asyncDebounce(operationId, handler, delay, 'event/target.value')
];

// Search helpers
export const searchAsYouType = (
  operationId: string,
  handler: string,
  queryPath: string[],
  delay = 300
): Action[] => [
  saveInput(queryPath),
  asyncCancel(operationId, handler, 'event/target.value')
];

// Counter helpers
export const createCounter = (path: string[]) => ({
  increment: (amount = 1) => increment(path, amount),
  decrement: (amount = 1) => decrement(path, amount),
  reset: () => save(path, 0),
  set: (value: number) => save(path, value)
});

// Toggle helpers
export const createToggle = (path: string[]) => ({
  toggle: () => toggle(path),
  enable: () => save(path, true),
  disable: () => save(path, false)
});

// Array helpers
export const createArray = (path: string[]) => ({
  add: (item: any) => push(path, item),
  remove: (item: any) => remove(path, item),
  clear: () => save(path, []),
  set: (items: any[]) => save(path, items)
});

// Object helpers
export const createObject = (path: string[]) => ({
  merge: (obj: Record<string, any>) => merge(path, obj),
  set: (obj: Record<string, any>) => save(path, obj),
  clear: () => save(path, {}),
  setField: (field: string, value: any) => save([...path, field], value)
});

// Validation helpers
export const createValidation = (
  fieldPath: string[],
  operationId: string,
  handler: string
) => ({
  validateOnChange: () => [
    saveInput(fieldPath),
    asyncAction(operationId, handler, 'cancel', 'event/target.value')
  ],
  validateOnBlur: () => validateOnBlur(operationId, handler, fieldPath),
  clearValidation: () => save([...fieldPath, 'validating'], false)
});
