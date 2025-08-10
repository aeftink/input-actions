import { Action } from '../../types';
import { Store } from '../types';

// This will only work if @reduxjs/toolkit is installed
let createSlice: any;
let configureStore: any;

try {
  const toolkit = require('@reduxjs/toolkit');
  createSlice = toolkit.createSlice;
  configureStore = toolkit.configureStore;
} catch (error) {
  // Redux Toolkit not available
}

/**
 * Adapter that makes a Redux store conform to our Store interface
 * Requires @reduxjs/toolkit as a peer dependency
 */
export class ReduxAdapter<TState = any> implements Store<TState> {
  private reduxStore: any;
  private initialState: TState;

  constructor(initialState: TState) {
    if (!createSlice || !configureStore) {
      throw new Error(
        'ReduxAdapter requires @reduxjs/toolkit to be installed. ' +
        'Run: npm install @reduxjs/toolkit'
      );
    }

    this.initialState = initialState;

    // Create Redux slice that handles our actions
    const slice = createSlice({
      name: 'inputActions',
      initialState,
      reducers: {
        executeAction: (state: any, reduxAction: any) => {
          const action: Action = reduxAction.payload;
          const [actionType] = action;

          switch (actionType) {
            case 'action/save': {
              const [, path, value] = action;
              this.setValueAtPath(state, path, value);
              break;
            }

            case 'action/toggle': {
              const [, path] = action;
              const currentValue = this.getValueAtPath(state, path);
              this.setValueAtPath(state, path, !currentValue);
              break;
            }

            case 'action/increment': {
              const [, path, amount = 1] = action;
              const currentValue = this.getValueAtPath(state, path) || 0;
              this.setValueAtPath(state, path, currentValue + amount);
              break;
            }

            case 'action/decrement': {
              const [, path, amount = 1] = action;
              const currentValue = this.getValueAtPath(state, path) || 0;
              this.setValueAtPath(state, path, currentValue - amount);
              break;
            }

            case 'action/push': {
              const [, path, item] = action;
              const currentArray = this.getValueAtPath(state, path) || [];
              this.setValueAtPath(state, path, [...currentArray, item]);
              break;
            }

            case 'action/remove': {
              const [, path, item] = action;
              const currentArray = this.getValueAtPath(state, path) || [];
              const filtered = currentArray.filter((x: any) => x !== item);
              this.setValueAtPath(state, path, filtered);
              break;
            }

            case 'action/merge': {
              const [, path, obj] = action;
              const currentValue = this.getValueAtPath(state, path) || {};
              this.setValueAtPath(state, path, { ...currentValue, ...obj });
              break;
            }

            case 'action/reset': {
              const [, path] = action;
              if (path) {
                this.setValueAtPath(state, path, this.getValueAtPath(this.initialState, path));
              } else {
                return this.initialState;
              }
              break;
            }

            case 'action/batch': {
              const [, actions] = action;
              actions.forEach((nestedAction: Action) => {
                slice.caseReducers.executeAction(state, { payload: nestedAction });
              });
              break;
            }

            default:
              console.warn(`Unknown action type: ${actionType}`);
          }
        }
      }
    });

    this.reduxStore = configureStore({
      reducer: slice.reducer
    });
  }

  getState(): TState {
    return this.reduxStore.getState();
  }

  subscribe(listener: (state: TState) => void): () => void {
    return this.reduxStore.subscribe(() => {
      listener(this.getState());
    });
  }

  dispatch(action: Action): void {
    // Async actions are handled elsewhere
    if (action[0].startsWith('action/async')) {
      console.warn('Async actions should be handled by async middleware or useLocalActions');
      return;
    }

    this.reduxStore.dispatch({
      type: 'inputActions/executeAction',
      payload: action
    });
  }

  private setValueAtPath(state: any, path: string[], value: any): void {
    let current = state;
    for (let i = 0; i < path.length - 1; i++) {
      if (!current[path[i]]) {
        current[path[i]] = {};
      }
      current = current[path[i]];
    }
    current[path[path.length - 1]] = value;
  }

  private getValueAtPath(state: any, path: string[]): any {
    return path.reduce((current, key) => current?.[key], state);
  }
}

// Factory function for easy creation
export const createReduxStore = <TState = any>(initialState: TState): Store<TState> => {
  return new ReduxAdapter(initialState);
};
