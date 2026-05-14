import { useBoundActions, useStateMachine, useStore } from '@input-actions/core';
import type { AppState } from '../types';

/**
 * Message composer. Two bindings:
 *  - `composer.draft.onChange` — saves draft + stamps `lastTypingAt`
 *  - `composer.send.onClick` — factory that reads draft + connection state
 *    at click time and either queues a send or stashes into the outbox
 */
export default function Composer() {
  const draft = useStore<AppState, string>((s) => s.composer.draft);
  const activeChannelId = useStore<AppState, string>((s) => s.activeChannelId);
  const { currentMode } = useStateMachine('connection');
  const connected = currentMode === 'connected';

  const draftHandlers = useBoundActions('composer.draft');
  const sendHandlers = useBoundActions('composer.send', {
    channelId: activeChannelId,
    draft,
    connected,
  });

  const disabled = !draft.trim();

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (!disabled) sendHandlers.onClick?.();
      }}
    >
      <input
        type="text"
        value={draft}
        placeholder={
          connected
            ? `Message ${activeChannelId}`
            : `Offline — messages will queue and send on reconnect`
        }
        onChange={(e) => draftHandlers.onChange?.(e)}
      />
      <button type="submit" disabled={disabled}>
        {connected ? 'Send' : 'Queue'}
      </button>
    </form>
  );
}
