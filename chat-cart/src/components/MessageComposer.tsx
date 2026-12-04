import {
  useAsyncOperation,
  useDispatch,
  useLocalActions,
  useStateMachine,
} from '@input-actions/core';

/**
 * MessageComposer demonstrates the LOCAL form / GLOBAL action seam:
 *
 *  - The textarea's `draft` is component-local via `useLocalActions` — it
 *    doesn't belong in the store; only this component cares about it.
 *  - The send action goes to the global store: it transitions the `chat`
 *    machine and runs the `sendMessage` async handler, which normalizes the
 *    saved message into `state.messages` via `successActions`.
 *  - `useAsyncOperation('send-message')` is the single-op read API. With the
 *    default `clearOnUnmount: true`, the lifecycle slot is cleared when this
 *    component unmounts. The MESSAGE itself lives in `state.messages` — only
 *    the request metadata is ephemeral.
 */
export default function MessageComposer() {
  const dispatch = useDispatch();
  const machine = useStateMachine('chat');
  const send = useAsyncOperation('send-message');

  const local = useLocalActions({ draft: '' });

  const sending = machine.currentMode === 'sending';
  const canSend = local.state.draft.trim().length > 0 && !sending;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;

    dispatch(['machine/transition', 'chat', 'sending']);
    dispatch([
      'action/async',
      'send-message',
      'sendMessage',
      {
        strategy: 'prevent',
        onError: [['machine/transition', 'chat', 'error']],
      },
      local.state.draft,
    ]);
    local.dispatch(['action/save', ['draft'], '']);
  };

  return (
    <form className="composer" onSubmit={handleSubmit}>
      <input
        type="text"
        value={local.state.draft}
        onChange={(e) =>
          local.dispatch(['action/save', ['draft'], e.target.value])
        }
        placeholder={sending ? 'Sending…' : 'Type a message…'}
        disabled={sending}
      />
      <button type="submit" disabled={!canSend}>
        Send
      </button>

      {machine.currentMode === 'error' && (
        <div className="error">
          Send failed{send.error ? `: ${send.error}` : ''}
          <button
            type="button"
            onClick={() => dispatch(['machine/transition', 'chat', 'idle'])}
          >
            Dismiss
          </button>
        </div>
      )}
    </form>
  );
}
