import { Action } from '../types.js';
import {
  deleteAtPath,
  getValueAtPath,
  setValueAtPath,
} from '../utils/path.utils.js';

/**
 * Apply a sync action to a state object and return the next state.
 *
 * Pure function: no side effects, no logging, no adapter knowledge. Adapters
 * call this from their `dispatch` to compute the next state, then commit via
 * their underlying mechanism (assigning `this.state`, returning from a slice
 * reducer, calling `set()` on a Zustand store, writing to a Jotai atom, ...).
 *
 * Returns `state` unchanged for:
 *   - async actions (`action/async*`): handled upstream by `asyncExecutor`.
 *   - machine actions (`machine/*`): handled upstream by `executeActions`.
 *   - `action/event`: an event-manipulation directive, not a state change.
 *   - unknown action types.
 *
 * Also returns `state` unchanged for writes that change nothing: saving the
 * value already at a path, merging keys that already match, removing an item
 * that isn't there, deleting an absent key (and batches made only of those).
 *
 * Reference-stability: when this returns a new state, the top-level reference
 * differs from `state`. Callers that compare references (`useSyncExternalStore`,
 * adapter notify loops) get correct change detection.
 */
export function applyAction<TState>(
  state: TState,
  action: Action,
  initialState: TState,
): TState {
  const [actionType] = action;

  switch (actionType) {
    case 'action/save': {
      const [, path, value] = action;
      return setValueAtPath(state, path, value);
    }

    case 'action/toggle': {
      const [, path] = action;
      const current = getValueAtPath(state, path);
      return setValueAtPath(state, path, !current);
    }

    case 'action/increment': {
      const [, path, amount = 1] = action;
      const current = getValueAtPath(state, path) || 0;
      return setValueAtPath(state, path, current + amount);
    }

    case 'action/decrement': {
      const [, path, amount = 1] = action;
      const current = getValueAtPath(state, path) || 0;
      return setValueAtPath(state, path, current - amount);
    }

    case 'action/push': {
      const [, path, item] = action;
      const current = getValueAtPath(state, path) || [];
      return setValueAtPath(state, path, [...current, item]);
    }

    case 'action/remove': {
      const [, path, item] = action;
      const current = getValueAtPath(state, path) || [];
      const next = current.filter((x: any) => x !== item);
      // Nothing removed -> no change (see setValueAtPath on reference stability).
      if (next.length === current.length) return state;
      return setValueAtPath(state, path, next);
    }

    case 'action/delete': {
      // Removes the slot at `path` entirely — `delete obj[key]` for object
      // keys, `splice` for numeric array indices. Pairs with `action/save`
      // the same way `action/remove` pairs with `action/push`. Use this
      // when the *absence* of the key matters (vs. setting it to undefined,
      // which leaves the key behind).
      const [, path] = action;
      return deleteAtPath(state, path);
    }

    case 'action/merge': {
      const [, path, obj] = action;
      const current = getValueAtPath(state, path);
      // Every merged key already holds that value -> no change. The spread
      // below always builds a fresh object, so this has to be checked here.
      if (
        current !== null &&
        typeof current === 'object' &&
        Object.keys(obj).every((k) => k in current && Object.is(current[k], obj[k]))
      ) {
        return state;
      }
      return setValueAtPath(state, path, { ...(current || {}), ...obj });
    }

    case 'action/reset': {
      const [, path] = action;
      if (path) {
        return setValueAtPath(state, path, getValueAtPath(initialState, path));
      }
      return initialState;
    }

    case 'action/batch': {
      const [, actions] = action;
      // Fold the action list into a single next-state value. Listeners fire
      // once at the adapter level rather than per nested action.
      return actions.reduce<TState>(
        (acc, nested) => applyAction(acc, nested, initialState),
        state,
      );
    }

    default:
      // action/event, action/async*, machine/*, and anything unknown.
      return state;
  }
}
