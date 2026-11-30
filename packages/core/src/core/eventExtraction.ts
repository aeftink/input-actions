import { EventPlaceholder } from '../types.js';
import { createComponentLogger } from '../utils/logger.js';

const logger = createComponentLogger('eventExtraction');

/**
 * Extract event data based on placeholder strings
 */
export function extractEventData(
  placeholder: string,
  event?: React.SyntheticEvent
): any {
  if (!event) return undefined;
  // Handlers forward their first argument as the event; for non-DOM
  // callbacks that's a plain value, which has no event fields.
  if (typeof event !== 'object') return undefined;

  const target = event.target as HTMLInputElement;

  switch (placeholder as EventPlaceholder) {
    case 'event/target.value':
      return target?.value;

    case 'event/target.checked':
      return (target as HTMLInputElement)?.checked;

    case 'event/target.selectedIndex':
      return (target as unknown as HTMLSelectElement)?.selectedIndex;

    case 'event/target.files':
      return (target as HTMLInputElement)?.files;

    case 'event/key':
      return (event as React.KeyboardEvent)?.key;

    case 'event/keyCode':
      return (event as React.KeyboardEvent)?.keyCode;

    case 'event/clientX':
      return (event as React.MouseEvent)?.clientX;

    case 'event/clientY':
      return (event as React.MouseEvent)?.clientY;

    case 'event/target.dataset':
      return target?.dataset;

    case 'event/timestamp':
      return event.timeStamp;

    case 'event/type':
      return event.type;

    case 'event/preventDefault':
      event.preventDefault?.();
      return true;

    case 'event/stopPropagation':
      event.stopPropagation?.();
      return true;

    default:
      logger.warn(`Unknown event placeholder: ${placeholder}`);
      return undefined;
  }
}
