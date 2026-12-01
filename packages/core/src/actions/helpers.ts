import { Action, AsyncConcurrencyStrategy } from '../types.js';

// Functions that build action tuples. Each returns the same tuple you could
// write by hand; they exist for brevity and autocompletion.

/** `['action/save', path, value]`: set the value at `path`. `value` may be an `'event/…'` placeholder. */
export const save = (path: string[], value: any): Action =>
  ['action/save', path, value];

/** `['action/toggle', path]`: flip the boolean at `path`. */
export const toggle = (path: string[]): Action =>
  ['action/toggle', path];

/** `['action/increment', path, amount]`: add `amount` to the number at `path` (missing counts as 0). */
export const increment = (path: string[], amount = 1): Action =>
  ['action/increment', path, amount];

/** `['action/decrement', path, amount]`: subtract `amount` from the number at `path` (missing counts as 0). */
export const decrement = (path: string[], amount = 1): Action =>
  ['action/decrement', path, amount];

/** `['action/reset', path]`: restore `path` to its initial value, or the whole state when `path` is omitted. */
export const reset = (path?: string[]): Action =>
  ['action/reset', path];

/** `['action/merge', path, obj]`: shallow-merge `obj` into the object at `path`. */
export const merge = (path: string[], obj: Record<string, any>): Action =>
  ['action/merge', path, obj];

/** `['action/push', path, item]`: append `item` to the array at `path` (missing counts as empty). */
export const push = (path: string[], item: any): Action =>
  ['action/push', path, item];

/** `['action/remove', path, item]`: remove every element `=== item` from the array at `path`. */
export const remove = (path: string[], item: any): Action =>
  ['action/remove', path, item];

/**
 * `['action/delete', path]`: remove the slot at `path`. Deletes an object key,
 * or splices a numeric array index. Use when absence of the key matters;
 * `save(path, undefined)` leaves the key in place.
 */
export const del = (path: string[]): Action => ['action/delete', path];

/** `['action/batch', actions]`: run `actions` in order as one store update. */
export const batch = (actions: Action[]): Action =>
  ['action/batch', actions];

/** Call `preventDefault()` on the triggering event. */
export const preventDefault = (): Action =>
  ['action/event', 'event/preventDefault'];

/** Call `stopPropagation()` on the triggering event. */
export const stopPropagation = (): Action =>
  ['action/event', 'event/stopPropagation'];

/**
 * `['action/async', operationId, handler, strategy, ...args]`: run the async
 * handler named `handler`, tracking it under `_async[operationId]`.
 * `strategy` decides what happens when the operation is already running.
 */
export const asyncAction = (
  operationId: string,
  handler: string,
  strategy: AsyncConcurrencyStrategy = 'allow',
  ...args: any[]
): Action => ['action/async', operationId, handler, strategy, ...args];

/** `asyncAction` with the `'prevent'` strategy: ignore new calls while one is running. */
export const asyncPrevent = (
  operationId: string,
  handler: string,
  ...args: any[]
): Action => ['action/async-prevent', operationId, handler, ...args];

/** `asyncAction` with the `'cancel'` strategy: abort the running call and start this one. */
export const asyncCancel = (
  operationId: string,
  handler: string,
  ...args: any[]
): Action => ['action/async-cancel', operationId, handler, ...args];

/** `asyncAction` with the `'debounce'` strategy: start only after `delay` ms without another call, aborting the previous call if it's still running. */
export const asyncDebounce = (
  operationId: string,
  handler: string,
  delay: number,
  ...args: any[]
): Action => ['action/async-debounce', operationId, handler, delay, ...args];

/** `asyncAction` with the `'queue'` strategy: run calls one after another, in order. */
export const asyncQueue = (
  operationId: string,
  handler: string,
  ...args: any[]
): Action => ['action/async-queue', operationId, handler, ...args];

/** Save the event's `target.value` to `path`. */
export const saveInput = (path: string[]): Action =>
  save(path, 'event/target.value');

/** Save the event's `target.checked` to `path`. */
export const saveCheckbox = (path: string[]): Action =>
  save(path, 'event/target.checked');

/** Save the event's `target.files` to `path`. */
export const saveFiles = (path: string[]): Action =>
  save(path, 'event/target.files');

/**
 * For `onBlur`: set `[...fieldPath, 'validating']` to true and run `handler`
 * with the field's value (`'prevent'` strategy). The handler's result actions
 * should clear the flag.
 */
export const validateOnBlur = (
  operationId: string,
  handler: string,
  fieldPath: string[]
): Action[] => [
  save([...fieldPath, 'validating'], true),
  asyncAction(operationId, handler, 'prevent', 'event/target.value')
];

/** For a form's `onSubmit`: prevent the browser submit, then run `handler` with `formData` (`'prevent'` strategy). */
export const submitForm = (
  operationId: string,
  handler: string,
  formData: any
): Action[] => [
  preventDefault(),
  asyncPrevent(operationId, handler, formData)
];

/** For `onChange`: save the input to `fieldPath`, then run `handler` once typing pauses for `delay` ms. */
export const autoSave = (
  operationId: string,
  handler: string,
  delay = 1000,
  fieldPath: string[]
): Action[] => [
  saveInput(fieldPath),
  asyncDebounce(operationId, handler, delay, 'event/target.value')
];

/**
 * For a search box's `onChange`: save the query to `queryPath`, then run
 * `handler` with it once typing pauses for `delay` ms. A search still
 * running when the next one starts is aborted.
 */
export const searchAsYouType = (
  operationId: string,
  handler: string,
  queryPath: string[],
  delay = 300
): Action[] => [
  saveInput(queryPath),
  asyncDebounce(operationId, handler, delay, 'event/target.value')
];

/** Action builders for a number at `path`: `increment`, `decrement`, `reset` (to 0) and `set`. */
export const createCounter = (path: string[]) => ({
  increment: (amount = 1) => increment(path, amount),
  decrement: (amount = 1) => decrement(path, amount),
  reset: () => save(path, 0),
  set: (value: number) => save(path, value)
});

/** Action builders for a boolean at `path`: `toggle`, `enable` and `disable`. */
export const createToggle = (path: string[]) => ({
  toggle: () => toggle(path),
  enable: () => save(path, true),
  disable: () => save(path, false)
});

/** Action builders for an array at `path`: `add`, `remove`, `clear` and `set`. */
export const createArray = (path: string[]) => ({
  add: (item: any) => push(path, item),
  remove: (item: any) => remove(path, item),
  clear: () => save(path, []),
  set: (items: any[]) => save(path, items)
});

/** Action builders for an object at `path`: `merge`, `set`, `clear` and `setField`. */
export const createObject = (path: string[]) => ({
  merge: (obj: Record<string, any>) => merge(path, obj),
  set: (obj: Record<string, any>) => save(path, obj),
  clear: () => save(path, {}),
  setField: (field: string, value: any) => save([...path, field], value)
});

/** Action lists for validating the field at `fieldPath` with `handler`: on change, on blur, and to clear the `validating` flag. */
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
