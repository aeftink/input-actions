/**
 * Control the shared clock in tests.
 *
 * @packageDocumentation
 */
// Test helpers for the shared clock, as `@input-actions/timers/testing`.
// Kept off the main entry so app code doesn't reach for them.
export { __advanceForTest, __resetForTest, getSnapshot, subscribe } from './clock.js';
