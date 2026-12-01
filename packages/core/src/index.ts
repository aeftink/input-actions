/**
 * Hooks, the action executor, state machines, bindings and the built-in store.
 *
 * @packageDocumentation
 */
// @input-actions/core public API.

import type { ComponentType as _ComponentType, ReactNode as _ReactNode } from 'react';
import { extractEventData as _extractEventData } from './core/eventExtraction.js';
import { executeActions as _executeActions } from './core/executeActions.js';
import {
    debug as _debug,
    error as _error,
    info as _info,
    logger as _logger,
    warn as _warn,
} from './utils/logger.js';
import {
    getInitialValueAtPath as _getInitialValueAtPath,
    getValueAtPath as _getValueAtPath,
    setValueAtPath as _setValueAtPath,
} from './utils/path.utils.js';

// Core Types (Action, AsyncOptions, FSM types, ...).
export * from './types.js';

// Local Actions Hook.
export { useLocalActions } from './hooks/useLocalActions.js';

// Store abstraction + hooks.
export {
    StoreProvider,
    useActions,
    useAsyncOperation,
    useAsyncOperations,
    useBoundActions,
    useDispatch,
    useExecuteActions,
    useMachines,
    useStateMachine,
    useStore,
} from './store/StoreProvider.js';

export type { MachineView } from './core/machineView.js';

// Action bindings — see ADR 0021.
export { defineBindings, validateBindings } from './bindings.js';
export type {
  BindingParams,
  BoundActionsFn,
  BoundHandler,
  BoundHandlers,
  Register,
  RegisteredBindings,
} from './bindings.js';

// Selector equality helper for useStore (ADR 0013).
export { shallowEqual } from './utils/shallowEqual.js';
export * from './store/types.js';

// Built-in SimpleStore (only adapter shipped with core; others are
// `@input-actions/<name>` packages).
export { createSimpleStore, SimpleStore } from './store/adapters/SimpleAdapter.js';

// SSR hydration helper — wraps client trees in server-component pages to
// merge initial server data into the existing store on first render.
export { HydrateStore } from './store/HydrateStore.js';

// The shared pure reducer (ADR 0015). Apps use it too: in tests, and to
// compute state on the server. Adapter authors can also get it from
// `@input-actions/core/adapter`.
export { applyAction } from './store/applyAction.js';

// Form Utilities.
export * from './form/validation.js';

// Action Helpers.
export * from './actions/helpers.js';

// Logger System.
export {
    configureLogging,
    createComponentLogger,
    createStoreLogger,
    disableLogging,
    enableDebugLogging,
    enableVerboseLogging,
    Logger,
    LogLevel,
    setDevelopmentLogging,
    setProductionLogging,
} from './utils/logger.js';
export type { LoggerConfig } from './utils/logger.js';

// ---------------------------------------------------------------------------
// Deprecated: internals that were exported by accident. They keep working
// until the review before 1.0 decides whether to remove them (roadmap,
// "Come back to before 1.0"). Declared as aliases so the TSDoc tag shows up
// at every use.

/** @deprecated Internal. Build handlers with `useActions()`, `actions` from `useLocalActions`, or `useExecuteActions()`. */
export const executeActions = _executeActions;
/** @deprecated Internal. The executor resolves `'event/…'` placeholders itself. */
export const extractEventData = _extractEventData;
/** @deprecated Internal path helper. Read state with `useStore` selectors instead. */
export const getValueAtPath = _getValueAtPath;
/** @deprecated Internal path helper. Write state with `['action/save', path, value]` instead. */
export const setValueAtPath = _setValueAtPath;
/** @deprecated Internal path helper, used by `action/reset`. */
export const getInitialValueAtPath = _getInitialValueAtPath;

/** @deprecated The library's own logger. Use `createComponentLogger(name)` for yours, and `configureLogging` to control output. */
export const logger = _logger;
/** @deprecated Logs through the library's logger. Use `createComponentLogger(name).debug`. */
export const debug = _debug;
/** @deprecated Logs through the library's logger. Use `createComponentLogger(name).info`. */
export const info = _info;
/** @deprecated Logs through the library's logger. Use `createComponentLogger(name).warn`. */
export const warn = _warn;
/** @deprecated Logs through the library's logger. Use `createComponentLogger(name).error`. */
export const error = _error;

/** @deprecated Import `ComponentType` from `react`. */
export type ComponentType<P = {}> = _ComponentType<P>;
/** @deprecated Import `ReactNode` from `react`. */
export type ReactNode = _ReactNode;
