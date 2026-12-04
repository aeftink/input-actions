import {
  useBoundActions,
  useDispatch,
  useLocalActions,
  useStore,
  type AsyncHandlers,
} from '@input-actions/core';
import { useMemo } from 'react';
import { createChannel } from '../mockBackend';
import type { AppState } from '../types';

interface ModalState {
  name: string;
  error: string;
  _async: Record<string, any>;
}

const modalInitial: ModalState = { name: '', error: '', _async: {} };

/**
 * New-channel modal. The form's state lives in `useLocalActions` — global
 * store is untouched during typing. Submitting fires a local async op via
 * `action/async-prevent` (no duplicate submits); onSuccess actions either
 * write to the global store via `useDispatch` (committed channel) or
 * surface an error in local state.
 *
 * Same action vocabulary as global — `action/save`, `action/async-prevent`,
 * `action/reset`. Demonstrates local↔global parity.
 */
export default function NewChannelModal() {
  const open = useStore<AppState, boolean>((s) => s.ui.newChannelOpen);
  const closeHandlers = useBoundActions('channel.new.close');
  const dispatchGlobal = useDispatch();

  // Local handler factory — closes over the global dispatch so the success
  // path can write to the global store. Reusing the same async machinery
  // (`action/async-prevent`) component-side as the chat does store-side.
  const handlers: AsyncHandlers = useMemo(
    () => ({
      createChannel: async (
        name: string,
        _opts: { signal: AbortSignal },
      ) => {
        const channel = await createChannel(name);
        // Commit to the global store via batch; this is *outside* the local
        // hook's reducer because the channel registry is global state.
        dispatchGlobal([
          'action/batch',
          [
            ['action/save', ['channels', channel.id], channel],
            ['action/push', ['channelOrder'], channel.id],
            ['action/save', ['activeChannelId'], channel.id],
            ['action/save', ['ui', 'newChannelOpen'], false],
            // Lazy history load for the brand-new channel.
            [
              'action/async',
              'history',
              'loadHistory',
              { strategy: 'allow' },
              channel.id,
            ],
          ],
        ]);
        return channel;
      },
    }),
    [dispatchGlobal],
  );

  const {
    state,
    actions,
    isLoading,
    hasError,
    getError,
  } = useLocalActions(modalInitial, handlers);

  if (!open) return null;

  const trimmed = state.name.trim();
  const submitDisabled = !trimmed || isLoading('create');

  return (
    <div
      className="modal-backdrop"
      onClick={() => closeHandlers.onClick?.()}
    >
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <header className="modal-header">
          <h3>New channel</h3>
          <button
            className="icon"
            onClick={() => closeHandlers.onClick?.()}
            aria-label="Close"
          >
            ×
          </button>
        </header>
        <form
          // Conditional dispatch: when disabled, only preventDefault; when
          // enabled, also fire the create. Both branches are pure action
          // data — the conditional is just which list to pass to actions(...).
          onSubmit={
            submitDisabled
              ? actions(['action/event', 'event/preventDefault'])
              : actions([
                  ['action/event', 'event/preventDefault'],
                  ['action/async-prevent', 'create', 'createChannel', trimmed],
                ])
          }
        >
          <input
            type="text"
            autoFocus
            value={state.name}
            placeholder="channel-name"
            onChange={actions(['action/save', ['name'], 'event/target.value'])}
          />
          <div className="modal-actions">
            <button
              type="button"
              className="ghost"
              onClick={() => closeHandlers.onClick?.()}
            >
              Cancel
            </button>
            <button type="submit" disabled={submitDisabled}>
              {isLoading('create') ? 'Creating...' : 'Create'}
            </button>
          </div>
          {hasError('create') && (
            <p className="error">{getError('create')}</p>
          )}
        </form>
      </div>
    </div>
  );
}
