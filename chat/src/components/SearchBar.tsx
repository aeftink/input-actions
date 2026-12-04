import { useAsyncOperation, useBoundActions, useStore } from '@input-actions/core';
import type { AppState } from '../types';

/**
 * Search field. Binding `search.input.onChange` saves the query AND fires
 * a debounced+cancelable async search (strategy: debounce, 200ms). The
 * async op's lifecycle (`_async.search`) drives the spinner.
 */
export default function SearchBar() {
  const query = useStore<AppState, string>((s) => s.search.query);
  const handlers = useBoundActions('search.input');
  const op = useAsyncOperation('search', { clearOnUnmount: false });

  return (
    <div className="search-bar">
      <input
        type="search"
        value={query}
        placeholder="Search messages..."
        onChange={(e) => handlers.onChange?.(e)}
      />
      {op.isLoading && <span className="hint">searching...</span>}
    </div>
  );
}
