import type { AppState } from './types';

// Seed channels exist before connection — names are static, but message
// history arrives via `loadHistory` async on first connect.
const seedChannels = {
  general: { id: 'general', name: '# general', topic: 'Town square' },
  random: { id: 'random', name: '# random', topic: 'Off-topic chatter' },
  releases: { id: 'releases', name: '# releases', topic: 'Ship notifications' },
};

export const initialState: AppState = {
  me: { id: 'me', name: 'You' },
  connection: { mode: 'disconnected' },
  channels: seedChannels,
  channelOrder: ['general', 'random', 'releases'],
  activeChannelId: 'general',
  messagesByChannel: { general: [], random: [], releases: [] },
  composer: { draft: '', lastTypingAt: 0 },
  search: { query: '' },
  outbox: [],
  presence: {},
  ui: { newChannelOpen: false },
  _async: {},
};
