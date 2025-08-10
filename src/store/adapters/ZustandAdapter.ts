import { Action } from '../../types';
import { getValueAtPath, setValueAtPath } from '../../utils/pathUtils';
import { Store } from '../types';

// This will only work if zustand is installed
let create: any;

try {
  const zustand = require('zustand');
  create = zustand.create;
} catch (error) {
  // Zustand not available
}

/**
 * Adapter that makes a Zustand store conform to our Store interface
 * Requires zustand as a peer dependency
 */
export class ZustandAdapter<TState = any> implements Store<TState> {
  private zustandStore: any;
  private listeners: Set<(state: TState) => void> = new Set();

  constructor(initialState: TState) {
    if (!create) {
      throw new Error(
        'ZustandAdapter requires zustand to be installed. ' +
        'Run: npm install zustand'
      );
    }

    this.zustandStore = create<TState & { dispatch: (action: Action) => void }>((set, get) => ({
      ...initialState,
      dispatch: (action: Action) => {
        const [actionType, ...args] = action;

        set((state) => {
          const newState = { ...state };

          switch (actionType) {
            case 'action/save': {
              const [path, value] = args;
              return setValueAtPath(newState, path, value);
            }

            case 'action/toggle': {
              const [path] = args;
              const currentValue = getValueAtPath(newState, path);
              return setValueAtPath(newState, path, !currentValue);
            }

            case 'action/increment': {
              const [path, amount = 1] = args;
              const currentValue = getValueAtPath(newState, path) || 0;
              return setValueAtPath(newState, path, currentValue + amount);
            }

            case 'action/decrement': {
              const [path, amount = 1] = args;
              const currentValue = getValueAtPath(newState, path) || 0;
              return setValueAtPath(newState, path, currentValue - amount);
            }

            case 'action/push': {
              const [path, item] = args;
              const currentArray = getValueAtPath(newState, path) || [];
              return setValueAtPath(newState, path, [...currentArray, item]);
            }

            case 'action/remove': {
              const [path, item] = args;
              const currentArray = getValueAtPath(newState, path) || [];
              const filtered = currentArray.filter((x: any) => x !== item);
              return setValueAtPath(newState, path, filtered);
            }

            case 'action/merge': {
              const [path, obj] = args;
              const currentValue = getValueAtPath(newState, path) || {};
              return setValueAtPath(newState, path, { ...currentValue, ...obj });
            }

            case 'action/reset': {
              const [path] = args;
              if (path) {
                return setValueAtPath(newState, path, getValueAtPath(initialState, path));
              } else {
                return { ...initialState, dispatch: newState.dispatch };
              }
            }

            case 'action/batch': {
              const [actions] = args;
              let batchState = newState;
              actions.forEach((nestedAction: Action) => {
                const [nestedType, ...nestedArgs] = nestedAction;
                // Apply each action in the batch
                switch (nestedType) {
                  case 'action/save':
                    batchState = setValueAtPath(batchState, nestedArgs[0], nestedArgs[1]);
                    break;
                  // Add other cases as needed
                }
              });
              return batchState;
            }

            default:
              if (!actionType.startsWith('action/async')) {
                console.warn(`Unknown action type: ${actionType}`);
              }
              return newState;
          }
        });

        // Notify our custom listeners
        const currentState = this.getState();
        this.listeners.forEach(listener => {
          listener(currentState);
        });
      }
    }));
  }

  getState(): TState {
    const state = this.zustandStore.getState();
    // Return state without the dispatch method
    const { dispatch, ...appState } = state;
    return appState as TState;
  }

  subscribe(listener: (state: TState) => void): () => void {
    this.listeners.add(listener);

    // Also subscribe to Zustand's built-in subscription
    const unsubscribeZustand = this.zustandStore.subscribe(
      (state: any) => {
        const { dispatch, ...appState } = state;
        listener(appState as TState);
      }
    );

    return () => {
      this.listeners.delete(listener);
      unsubscribeZustand();
    };
  }

  dispatch(action: Action): void {
    // Async actions are handled elsewhere
    if (action[0].startsWith('action/async')) {
      console.warn('Async actions should be handled by async middleware or useLocalActions');
      return;
    }

    this.zustandStore.getState().dispatch(action);
  }
}

// Factory function for easy creation
export const createZustandStore = <TState = any>(initialState: TState): Store<TState> => {
  return new ZustandAdapter(initialState);
};
