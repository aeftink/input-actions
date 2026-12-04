import type { Action, AsyncHandlers, Store } from '@input-actions/core';
import type { AppState, Message } from './types';
import * as backend from './mockBackend';

// Async handler factory. We close over the constructed store so handlers can
// dispatch follow-up actions (push received messages, retry on failure, drain
// the outbox). The runtime async executor passes `{signal}` as the last arg
// and tracks lifecycle in `_async[opId]` automatically — see ADR 0008.
export function createAsyncHandlers(
  store: Store<AppState>,
): AsyncHandlers {
  const getState = () => store.getState();
  const dispatch = (a: Action) => store.dispatch(a);

  return {
    // CONNECT — strategy: prevent (set on dispatch). Throws → FSM transitions
    // back to `disconnected` via onError. Used for both first-connect and
    // reconnect attempts.
    connect: async (_opts: { signal: AbortSignal }) => {
      await backend.connect();
      return true;
    },

    // SEND MESSAGE — strategy: queue at call sites. Multiple sends in flight
    // drain in order; one sender at a time keeps the outbox semantic clean.
    sendMessage: async (
      channelId: string,
      text: string,
      _opts: { signal: AbortSignal },
    ): Promise<Message> => {
      const state = getState();
      const message = await backend.sendMessage(
        channelId,
        state.me.id,
        state.me.name,
        text,
      );
      // Append the server-confirmed message to the channel.
      dispatch(['action/push', ['messagesByChannel', channelId], message]);
      return message;
    },

    // LOAD HISTORY — strategy: allow. Per-channel history fetches are
    // independent; running two simultaneously is fine.
    loadHistory: async (
      channelId: string,
      _opts: { signal: AbortSignal },
    ): Promise<Message[]> => {
      const history = await backend.loadHistory(channelId);
      // Prepend (existing messages may have arrived during the fetch).
      const state = getState();
      const existing = state.messagesByChannel[channelId] ?? [];
      const seen = new Set(existing.map((m) => m.id));
      const fresh = history.filter((m) => !seen.has(m.id));
      dispatch([
        'action/save',
        ['messagesByChannel', channelId],
        [...fresh, ...existing],
      ]);
      return history;
    },

    // SEARCH — strategy: debounce + cancel. The cancel signal aborts the
    // in-flight backend call so older queries never overwrite newer ones.
    searchMessages: async (
      query: string,
      opts: { signal: AbortSignal },
    ): Promise<Message[]> => {
      const state = getState();
      const allMessages = Object.values(state.messagesByChannel).flat();
      return backend.searchMessages(query, allMessages, opts.signal);
    },

    // CREATE CHANNEL — used by the NewChannelModal which runs on
    // useLocalActions. Returning the channel lets the modal's onSuccess
    // dispatch follow-up actions at the call site.
    createChannel: async (
      name: string,
      _opts: { signal: AbortSignal },
    ) => {
      const channel = await backend.createChannel(name);
      return channel;
    },

    // FLUSH OUTBOX — fired from the connection FSM's onEnter('connected')
    // hook. Returns one queued send per pending entry, plus clearing the
    // outbox, as successActions. Those go through the provider's dispatch,
    // which runs async actions; `store.dispatch` (above) is the adapter's
    // sync-only dispatch and would drop them. Queue strategy serialises the
    // sends.
    flushOutbox: async (_opts: { signal: AbortSignal }) => {
      const pending = getState().outbox;
      if (pending.length === 0) return { count: 0 };
      const successActions: Action[] = [
        ...pending.map((item): Action => [
          'action/async-queue',
          'send-message',
          'sendMessage',
          item.channelId,
          item.text,
        ]),
        ['action/save', ['outbox'], []],
      ];
      return { count: pending.length, successActions };
    },
  };
}
