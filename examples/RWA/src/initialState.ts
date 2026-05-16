import { snapshot } from './mockBackend';
import type { AppState } from './types';

// Pull a deep-cloned starter view from the mock backend. Cloning at the
// boundary ensures the React state and the backend's mutable records never
// share references — Immer can freeze state without affecting the backend's
// ability to mutate its own records on the next API call.
const starter = snapshot();

export const initialState: AppState = {
  users: starter.users,
  bankAccounts: starter.bankAccounts,
  transactions: starter.transactions,
  transactionOrder: { public: [], contacts: [], personal: [] },

  currentUserId: null,
  view: 'auth',
  feedTab: 'personal',
  selectedTransactionId: null,

  auth: { mode: 'unauthenticated' },
  authScreen: 'login',
  loginForm: { username: 'walter', password: 'demo' }, // pre-filled for the demo
  signupForm: { username: '', password: '', firstName: '', lastName: '' },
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

  offer: { expiresAt: null },
  notifications: [],

  _async: {},
};
