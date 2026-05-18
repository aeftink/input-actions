// Initial-state factory. The server passes an `InitialAppData` payload
// derived from the session + first-page fetch; this fills out the rest
// of the AppState shape with neutral defaults so the client store can
// start running without further bootstrapping.

import type { AppState, InitialAppData } from './types';

export function buildInitialState(data: InitialAppData): AppState {
  return {
    users: data.users,
    bankAccounts: data.bankAccounts,
    transactions: data.transactions,
    transactionOrder: {
      public: [],
      contacts: [],
      personal: data.feed.tab === 'personal' ? data.feed.ids : [],
    },

    currentUserId: data.currentUser.id,

    feedTab: data.feed.tab,
    search: { query: '', results: [] },

    draft: {
      mode: 'idle',
      kind: 'pay',
      recipientId: '',
      amount: '',
      note: '',
      completedId: null,
    },

    commentDraft: '',
    bankForm: { bankName: '', account: '', routing: '' },

    offer: { expiresAt: data.offer.expiresAt },

    notifications: [],

    _async: {},
  };
}
