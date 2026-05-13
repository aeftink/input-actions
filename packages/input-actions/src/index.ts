// src/index.ts

// Core Types
export * from './types';

// Local Actions Hook
export { useLocalActions } from './hooks/useLocalActions';

// Store Abstraction
export { StoreProvider, useDispatch, useAsyncOperation, useAsyncOperations, useExecuteActions, useStateMachine, useStore } from './store/StoreProvider';
export * from './store/types';

// Store Adapters
export {
    createReduxStore,
    createReduxStoreSync, ensureReduxToolkitLoaded, isReduxToolkitAvailable, ReduxAdapter
} from './store/adapters/ReduxAdapter';
export { createSimpleStore, SimpleStore } from './store/adapters/SimpleAdapter';
export {
    createZustandStore,
    createZustandStoreSync, ensureZustandLoaded, isZustandAvailable, ZustandAdapter
} from './store/adapters/ZustandAdapter';
export {
    createJotaiStore,
    createJotaiStoreSync, ensureJotaiLoaded, isJotaiAvailable, JotaiAdapter
} from './store/adapters/JotaiAdapter';
export {
    createThingStore,
    createThingStoreSync, ensureThingAtomLoaded, isThingAtomAvailable, ThingAdapter
} from './store/adapters/ThingAdapter';
export { applyAction } from './store/applyAction';

// Core Utilities
export { extractEventData } from './core/eventExtraction';
export { executeActions } from './core/executeActions';

// Form Utilities
export * from './form/validation';
export {
    getInitialValueAtPath, getValueAtPath, setValueAtPath
} from './utils/path.utils';

// Action Helpers
export * from './actions/helpers';

// Logger System
export {
    createComponentLogger,
    createStoreLogger, debug, disableLogging, enableDebugLogging,
    enableVerboseLogging, error, info, Logger, logger, LogLevel, setDevelopmentLogging, setProductionLogging, warn
} from './utils/logger';

// Re-export React for convenience
export type { ComponentType, ReactNode } from 'react';
