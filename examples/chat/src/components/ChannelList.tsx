import { useBoundActions, useStore } from '@input-actions/core';
import type { AppState, Channel } from '../types';

/**
 * Channel list. Selection routes through `channel.select`, which is a
 * factory binding: clicking dispatches a batch (save activeChannelId, cancel
 * any in-flight search, kick off history load).
 *
 * The "new channel" button uses a separate bound id; the modal it opens
 * lives in NewChannelModal and uses `useLocalActions` for its form state.
 */
export default function ChannelList() {
  const channels = useStore<AppState, Channel[]>(
    (s) => s.channelOrder.map((id) => s.channels[id]).filter(Boolean),
    shallowEqualByRef,
  );
  const activeId = useStore<AppState, string>((s) => s.activeChannelId);
  const newHandlers = useBoundActions('channel.new');

  return (
    <section className="panel">
      <header className="panel-header">
        <h3>Channels</h3>
        {newHandlers.onClick && (
          <button
            className="icon"
            onClick={() => newHandlers.onClick?.()}
            aria-label="New channel"
          >
            +
          </button>
        )}
      </header>
      <ul className="channel-list">
        {channels.map((c) => (
          <ChannelRow key={c.id} channel={c} active={c.id === activeId} />
        ))}
      </ul>
    </section>
  );
}

function ChannelRow({ channel, active }: { channel: Channel; active: boolean }) {
  const handlers = useBoundActions('channel.select', { id: channel.id });
  return (
    <li>
      <button
        className={`channel-row${active ? ' active' : ''}`}
        onClick={() => handlers.onClick?.()}
      >
        <span className="channel-name">{channel.name}</span>
        <span className="channel-topic">{channel.topic}</span>
      </button>
    </li>
  );
}

function shallowEqualByRef<T>(a: T[], b: T[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
