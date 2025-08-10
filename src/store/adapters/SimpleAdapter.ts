import { Action } from '../../types';
import { setValueAtPath } from '../../utils/path.utils';
import { Store } from '../types';

/**
 * Simple store implementation using just plain JavaScript objects
 * No external dependencies required
 */
export class SimpleStore<TState = any> implements Store<TState> {
  private state: TState;
  private listeners: Set<(state: TState) => void> = new Set();

  constructor(initialState: TState) {
    this.state = initialState;
  }

  getState(): TState {
    return this.state;
  }

  subscribe(listener: (state: TState) => void): () => void {
    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  dispatch(action: Action): void {
    const [actionType] = action;

    switch (actionType) {
      case 'action/save': {
        const [, path, value] = action;
        this.state = setValueAtPath(this.state, path, value);
        break;
      }

      case 'action/toggle': {
        const [, path] = action;
        const currentValue = this.getValueAtPath(path);
        this.state = setValueAtPath(this.state, path, !currentValue);
        break;
      }

      case 'action/increment': {
        const [, path, amount = 1] = action;
        const currentValue = this.getValueAtPath(path) || 0;
        this.state = setValueAtPath(this.state, path, currentValue + amount);
        break;
      }

      case 'action/decrement': {
        const [, path, amount = 1] = action;
        const currentValue = this.getValueAtPath(path) || 0;
        this.state = setValueAtPath(this.state, path, currentValue - amount);
        break;
      }

      case 'action/push': {
        const [, path, item] = action;
        const currentArray = this.getValueAtPath(path) || [];
        this.state = setValueAtPath(this.state, path, [...currentArray, item]);
        break;
      }

      case 'action/remove': {
        const [, path, item] = action;
        const currentArray = this.getValueAtPath(path) || [];
        const filtered = currentArray.filter((x: any) => x !== item);
        this.state = setValueAtPath(this.state, path, filtered);
        break;
      }

      case 'action/merge': {
        const [, path, obj] = action;
        const currentValue = this.getValueAtPath(path) || {};
        this.state = setValueAtPath(this.state, path, { ...currentValue, ...obj });
        break;
      }

      case 'action/reset': {
        const [, path] = action;
        if (path) {
          // Reset specific path to undefined
          this.state = setValueAtPath(this.state, path, undefined);
        } else {
          // Reset entire state - would need initial state reference
          console.warn('Full state reset not implemented in SimpleStore');
        }
        break;
      }

      case 'action/batch': {
        const [, actions] = action;
        actions.forEach((nestedAction: Action) => this.dispatch(nestedAction));
        return; // Don't notify listeners for each action in batch
      }

      // Async actions would be handled by the component's async system
      case 'action/async':
      case 'action/async-prevent':
      case 'action/async-cancel':
      case 'action/async-queue':
      case 'action/async-debounce':
        console.warn('Async actions should be handled by useLocalActions or a global async system');
        return;

      default:
        console.warn(`Unknown action type: ${actionType}`);
        return;
    }

    // Notify all listeners
    this.listeners.forEach(listener => {
      listener(this.state);
    });
  }

  private getValueAtPath(path: string[]): any {
    // @ts-expect-error - Dynamic property access on potentially unknown object shape
    return path.reduce((current, key) => current?.[key], this.state);
  }
}

// Factory function for easy creation
export const createSimpleStore = <TState = any>(initialState: TState): Store<TState> => {
  return new SimpleStore(initialState);
};
