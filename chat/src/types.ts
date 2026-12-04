// Domain types for the chat example.
// Connection lifecycle is driven by a state machine; see machine.ts.

export type ConnectionMode =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface Message {
  id: string;
  channelId: string;
  authorId: string;
  authorName: string;
  text: string;
  timestamp: number;
}

export interface Channel {
  id: string;
  name: string;
  topic: string;
}

export interface PendingMessage {
  tempId: string;
  channelId: string;
  text: string;
  enqueuedAt: number;
}

export interface PresenceEntry {
  userId: string;
  name: string;
  typing: boolean;
}

export interface User {
  id: string;
  name: string;
}

export interface AppState {
  me: User;
  connection: { mode: ConnectionMode; lastError?: string };
  channels: Record<string, Channel>;
  channelOrder: string[];
  activeChannelId: string;
  messagesByChannel: Record<string, Message[]>;
  composer: { draft: string; lastTypingAt: number };
  search: { query: string };
  outbox: PendingMessage[];
  presence: Record<string, PresenceEntry>;
  ui: { newChannelOpen: boolean };
  _async: Record<string, any>;
}
