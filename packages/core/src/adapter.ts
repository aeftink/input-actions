/**
 * What a store adapter package needs: the shared reducer and a logger.
 *
 * @packageDocumentation
 */
// @input-actions/core/adapter: what a store adapter package needs, apart
// from the public types it shares with apps (`Store`, `Action`).
//
// The adapters in this repo import from here. If you're writing your own,
// see how @input-actions/redux uses these two.

// The shared reducer every adapter commits through (ADR 0015).
export { applyAction } from './store/applyAction.js';
// A logger with the adapter's name as its prefix, controlled by
// `configureLogging` like the rest of the library.
export { createStoreLogger } from './utils/logger.js';
export type { Action } from './types.js';
export type { Store } from './store/types.js';
