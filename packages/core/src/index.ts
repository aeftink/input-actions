// @input-actions/core public API.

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
    useStateMachine,
    useStore,
} from './store/StoreProvider.js';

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

// Shared applyAction reducer — exported for adapter authors.
export { applyAction } from './store/applyAction.js';

// Core utilities.
export { extractEventData } from './core/eventExtraction.js';
export { executeActions } from './core/executeActions.js';

// Form Utilities.
export * from './form/validation.js';
export {
    getInitialValueAtPath, getValueAtPath, setValueAtPath
} from './utils/path.utils.js';

// Action Helpers.
export * from './actions/helpers.js';

// Logger System.
export {
    createComponentLogger,
    createStoreLogger,
    debug,
    disableLogging,
    enableDebugLogging,
    enableVerboseLogging,
    error,
    info,
    Logger,
    logger,
    LogLevel,
    setDevelopmentLogging,
    setProductionLogging,
    warn,
} from './utils/logger.js';

// Re-export React types for convenience.
export type { ComponentType, ReactNode } from 'react';
