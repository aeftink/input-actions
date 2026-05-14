import { useStore } from '@input-actions/core';
import { store } from '../store';

/**
 * Undo / redo buttons. Reads `canUndo` / `canRedo` directly off the adapter
 * (not part of the standard `Store<T>` interface — these are extensions
 * specific to `ThingAdapter` when its history option is enabled).
 *
 * `useStore()` with no selector subscribes to every store change. We don't
 * need its value here, only the re-render trigger — `canUndo` and `canRedo`
 * are computed on render from the History wrapper's internal stacks.
 */
export default function HistoryBar() {
  // Subscribe to all changes so canUndo/canRedo refresh after every action,
  // undo, or redo.
  useStore();

  return (
    <div className="history-bar">
      <button onClick={() => store.undo()} disabled={!store.canUndo()}>
        ← Undo
      </button>
      <button onClick={() => store.redo()} disabled={!store.canRedo()}>
        Redo →
      </button>
      <button
        className="ghost"
        onClick={() => store.clearHistory()}
        disabled={!store.canUndo() && !store.canRedo()}
        title="Clear the undo/redo stacks (state unchanged)"
      >
        Clear history
      </button>
    </div>
  );
}
