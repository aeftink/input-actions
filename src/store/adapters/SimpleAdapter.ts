// src/store/adapters/SimpleAdapter.ts
import { Action } from '../../types';
import { createStoreLogger } from '../../utils/logger';
import { getValueAtPath, setValueAtPath } from '../../utils/path.utils';
import { Store } from '../types';

/**
 * Simple store implementation using just plain JavaScript objects
 * No external dependencies required
 */
export class SimpleStore<TState = any> implements Store<TState> {
  private state: TState;
  private initialState: TState;
  private listeners: Set<(state: TState) => void> = new Set();
  private logger = createStoreLogger('SimpleStore');

  constructor(initialState: TState) {
    this.logger.debug('Constructor called with initial state:', initialState);

    // Defensive check - ensure we have a valid initial state
    if (initialState === undefined || initialState === null) {
      this.logger.error('Initial state is null or undefined!');
      this.state = {} as TState; // Fallback to empty object
      this.initialState = {} as TState;
    } else {
      this.state = initialState;
      this.initialState = initialState;
    }

    // CRITICAL: Bind all methods to preserve 'this' context when passed around
    this.dispatch = this.dispatch.bind(this);
    this.getState = this.getState.bind(this);
    this.subscribe = this.subscribe.bind(this);

    this.logger.debug('State initialized successfully:', this.state);
  }

  getState(): TState {
    if (this.state === undefined) {
      this.logger.error('getState(): State is undefined!');
      return {} as TState;
    }
    this.logger.debug('getState() called, returning:', this.state);
    return this.state;
  }

  subscribe(listener: (state: TState) => void): () => void {
    this.logger.debug(`Adding listener, total listeners: ${this.listeners.size + 1}`);
    this.listeners.add(listener);

    return () => {
      this.logger.debug(`Removing listener, total listeners: ${this.listeners.size - 1}`);
      this.listeners.delete(listener);
    };
  }

  dispatch(action: Action): void {
    this.logger.debug('Dispatching action:', action);

    // Defensive check for state
    if (this.state === undefined || this.state === null) {
      this.logger.error('dispatch(): State is undefined! Cannot dispatch action:', action);
      return;
    }

    const [actionType] = action;
    let prevState;

    try {
      prevState = JSON.parse(JSON.stringify(this.state));
    } catch (error) {
      this.logger.warn('Could not clone state for comparison:', error);
      prevState = this.state;
    }

    switch (actionType) {
      case 'action/save': {
        const [, path, value] = action;
        this.logger.debug(`Saving value at path [${path.join(', ')}]:`, value);
        try {
          this.state = setValueAtPath(this.state, path, value);
          this.logger.debug('Save operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/save:', error);
        }
        break;
      }

      case 'action/toggle': {
        const [, path] = action;
        const currentValue = this.getValueAtPath(path);
        this.logger.debug(`Toggling value at path [${path.join(', ')}] from: ${currentValue} to: ${!currentValue}`);
        try {
          this.state = setValueAtPath(this.state, path, !currentValue);
          this.logger.debug('Toggle operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/toggle:', error);
        }
        break;
      }

      case 'action/increment': {
        const [, path, amount = 1] = action;
        const currentValue = this.getValueAtPath(path) || 0;
        this.logger.debug(`Incrementing value at path [${path.join(', ')}] by ${amount}: ${currentValue} -> ${currentValue + amount}`);
        try {
          this.state = setValueAtPath(this.state, path, currentValue + amount);
          this.logger.debug('Increment operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/increment:', error);
        }
        break;
      }

      case 'action/decrement': {
        const [, path, amount = 1] = action;
        const currentValue = this.getValueAtPath(path) || 0;
        this.logger.debug(`Decrementing value at path [${path.join(', ')}] by ${amount}: ${currentValue} -> ${currentValue - amount}`);
        try {
          this.state = setValueAtPath(this.state, path, currentValue - amount);
          this.logger.debug('Decrement operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/decrement:', error);
        }
        break;
      }

      case 'action/push': {
        const [, path, item] = action;
        const currentArray = this.getValueAtPath(path) || [];
        this.logger.debug(`Pushing item to array at path [${path.join(', ')}]:`, item);
        try {
          this.state = setValueAtPath(this.state, path, [...currentArray, item]);
          this.logger.debug('Push operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/push:', error);
        }
        break;
      }

      case 'action/remove': {
        const [, path, item] = action;
        const currentArray = this.getValueAtPath(path) || [];
        const filtered = currentArray.filter((x: any) => x !== item);
        this.logger.debug(`Removing item from array at path [${path.join(', ')}]:`, item);
        try {
          this.state = setValueAtPath(this.state, path, filtered);
          this.logger.debug('Remove operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/remove:', error);
        }
        break;
      }

      case 'action/merge': {
        const [, path, obj] = action;
        const currentValue = this.getValueAtPath(path) || {};
        this.logger.debug(`Merging object at path [${path.join(', ')}]:`, obj);
        try {
          this.state = setValueAtPath(this.state, path, { ...currentValue, ...obj });
          this.logger.debug('Merge operation completed successfully');
        } catch (error) {
          this.logger.error('Error in action/merge:', error);
        }
        break;
      }

      case 'action/reset': {
        const [, path] = action;
        if (path) {
          const initialAtPath = getValueAtPath(this.initialState, path);
          this.logger.debug(
            `Resetting path [${path.join(', ')}] to initial value:`,
            initialAtPath,
          );
          try {
            this.state = setValueAtPath(this.state, path, initialAtPath);
            this.logger.debug('Reset operation completed successfully');
          } catch (error) {
            this.logger.error('Error in action/reset:', error);
          }
        } else {
          this.logger.debug('Resetting entire state to initial value');
          this.state = this.initialState;
        }
        break;
      }

      case 'action/batch': {
        const [, actions] = action;
        this.logger.debug(`Executing batch of ${actions.length} actions`);
        actions.forEach((nestedAction: Action) => this.dispatch(nestedAction));
        return; // Don't notify listeners for each action in batch
      }

      // Async actions would be handled by the component's async system
      case 'action/async':
      case 'action/async-prevent':
      case 'action/async-cancel':
      case 'action/async-queue':
      case 'action/async-debounce':
        this.logger.warn('Async actions should be handled by useLocalActions or a global async system');
        return;

      default:
        this.logger.warn(`Unknown action type: ${actionType}`);
        return;
    }

    this.logger.debug('State changed from:', prevState, 'to:', this.state);
    this.logger.debug(`Notifying ${this.listeners.size} listeners`);

    // Notify all listeners
    this.listeners.forEach((listener, index) => {
      try {
        this.logger.debug(`Calling listener ${index}`);
        listener(this.state);
      } catch (error) {
        this.logger.error(`Error calling listener ${index}:`, error);
      }
    });
  }

  private getValueAtPath(path: string[]): any {
    if (this.state === undefined || this.state === null) {
      this.logger.warn('getValueAtPath(): State is undefined, returning undefined');
      return undefined;
    }

    try {
      // @ts-expect-error - Dynamic property access on potentially unknown object shape
      const value = path.reduce((current, key) => current?.[key], this.state);
      this.logger.debug(`getValueAtPath([${path.join(', ')}]) = `, value);
      return value;
    } catch (error) {
      this.logger.error('getValueAtPath(): Error accessing path:', path, error);
      return undefined;
    }
  }
}

// Factory function for easy creation
export const createSimpleStore = <TState = any>(initialState: TState): Store<TState> => {
  const logger = createStoreLogger('createSimpleStore');
  logger.debug('Creating SimpleStore with initial state:', initialState);
  return new SimpleStore(initialState);
};
