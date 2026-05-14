import { useEffect, useRef } from 'react';
import { useAsyncOperation, useStore } from '@input-actions/core';
import type { AppState, Message } from '../types';

/**
 * Message list for the active channel, with search overlay. When
 * `search.query` is non-empty the view switches to search results — the
 * search async op (strategy: cancel+debounce) populates `_async.search.data`.
 *
 * History is fetched on channel-switch (strategy: allow) via the
 * `channel.select` binding; loading state is read from `_async.history`.
 */
export default function MessageView() {
  const activeId = useStore<AppState, string>((s) => s.activeChannelId);
  const messages = useStore<AppState, Message[]>(
    (s) => s.messagesByChannel[s.activeChannelId] ?? [],
  );
  const searchQuery = useStore<AppState, string>(
    (s) => s.search.query.trim(),
  );

  const historyOp = useAsyncOperation('history', { clearOnUnmount: false });
  const searchOp = useAsyncOperation('search', { clearOnUnmount: false });

  // Auto-scroll on new messages.
  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scrollerRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const isSearching = searchQuery.length > 0;
  const results = (searchOp.data as Message[] | undefined) ?? [];

  return (
    <section className="messages" ref={scrollerRef}>
      {isSearching ? (
        <SearchView query={searchQuery} results={results} loading={searchOp.isLoading} />
      ) : (
        <ChannelMessages
          messages={messages}
          channelId={activeId}
          loading={historyOp.isLoading}
        />
      )}
    </section>
  );
}

function ChannelMessages({
  messages,
  channelId,
  loading,
}: {
  messages: Message[];
  channelId: string;
  loading: boolean;
}) {
  if (loading && messages.length === 0) {
    return <p className="hint">Loading history for #{channelId}...</p>;
  }
  if (messages.length === 0) {
    return <p className="hint">No messages yet. Say hi 👋</p>;
  }
  return (
    <ul className="message-list">
      {messages.map((m) => (
        <MessageRow key={m.id} message={m} />
      ))}
    </ul>
  );
}

function SearchView({
  query,
  results,
  loading,
}: {
  query: string;
  results: Message[];
  loading: boolean;
}) {
  return (
    <>
      <p className="hint">
        {loading
          ? `Searching for "${query}"...`
          : `${results.length} match${results.length === 1 ? '' : 'es'} for "${query}"`}
      </p>
      <ul className="message-list">
        {results.map((m) => (
          <MessageRow key={m.id} message={m} />
        ))}
      </ul>
    </>
  );
}

function MessageRow({ message }: { message: Message }) {
  const mine = useStore<AppState, boolean>(
    (s) => message.authorId === s.me.id,
  );
  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <li className={`message${mine ? ' mine' : ''}`}>
      <div className="message-head">
        <span className="author">{message.authorName}</span>
        <span className="time">{time}</span>
      </div>
      <div className="message-text">{message.text}</div>
    </li>
  );
}
