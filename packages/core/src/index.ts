// @input-actions/core public API.

// Core Types (Action, AsyncOptions, FSM types, ...).
export * from './types';

// Local Actions Hook.
export { useLocalActions } from './hooks/useLocalActions';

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
} from './store/StoreProvider';

// Action bindings — see ADR 0021.
export { defineBindings, validateBindings } from './bindings';
export type {
  BindingParams,
  BoundActionsFn,
  BoundHandler,
  BoundHandlers,
  Register,
  RegisteredBindings,
} from './bindings';

// Selector equality helper for useStore (ADR 0013).
export { shallowEqual } from './utils/shallowEqual';
export * from './store/types';

// Built-in SimpleStore (only adapter shipped with core; others are
// `@input-actions/<name>` packages).
export { createSimpleStore, SimpleStore } from './store/adapters/SimpleAdapter';

// SSR hydration helper — wraps client trees in server-component pages to
// merge initial server data into the existing store on first render.
export { HydrateStore } from './store/HydrateStore';

// Shared applyAction reducer — exported for adapter authors.
export { applyAction } from './store/applyAction';

// Core utilities.
export { extractEventData } from './core/eventExtraction';
export { executeActions } from './core/executeActions';

// Form Utilities.
export * from './form/validation';
export {
    getInitialValueAtPath, getValueAtPath, setValueAtPath
} from './utils/path.utils';

// Action Helpers.
export * from './actions/helpers';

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
} from './utils/logger';

// Re-export React types for convenience.
export type { ComponentType, ReactNode } from 'react';
