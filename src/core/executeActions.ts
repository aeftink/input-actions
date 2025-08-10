import { Action } from '../types';
import { extractEventData } from './eventExtraction';

/**
 * Execute a list of actions by processing them and dispatching to the store
 * This function is store-agnostic and works with any dispatch function
 */
export function executeActions(
  actions: Action[] | undefined,
  dispatch: (action: Action) => void,
  event?: React.SyntheticEvent
): void {
  if (!actions) return;

  actions.forEach((action) => {
    const [actionType, ...args] = action;

    // Handle event actions directly here since they need access to the event
    if (actionType === 'action/event') {
      const [eventAction] = args;
      if (event) {
        extractEventData(eventAction as string, event);
      } else {
        console.warn(`Event action ${eventAction} called without event context`);
      }
      return; // Don't dispatch event actions to the store
    }

    // Process arguments - replace event placeholders with actual values
    const processedArgs = args.map(arg => {
      if (typeof arg === 'string' && arg.startsWith('event/')) {
        return extractEventData(arg, event);
      }
      // Handle nested arrays (for batch operations)
      if (Array.isArray(arg)) {
        return arg.map(nestedArg =>
          typeof nestedArg === 'string' && nestedArg.startsWith('event/')
            ? extractEventData(nestedArg, event)
            : nestedArg
        );
      }
      return arg;
    });

    // Dispatch the processed action
    dispatch([actionType, ...processedArgs] as Action);
  });
}
