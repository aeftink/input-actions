// Domain types for the RWA example. Mirrors the shape of the Cypress
// Real World App but simplified for state-management focus.

export type AuthMode =
  | 'unauthenticated'
  | 'signing-in'
  | 'signing-up'
  | 'authenticated'
  | 'signing-out';

/** Which auth screen variant is currently shown. */
export type AuthScreenMode = 'login' | 'signup';

export type NewTxMode =
  | 'idle'
  | 'amount'
  | 'recipient'
  | 'review'
  | 'submitting'
  | 'done'
  | 'failed';

export type FeedTab = 'public' | 'contacts' | 'personal';

export type TopView = 'auth' | 'feed' | 'detail' | 'new-tx' | 'banks';

export interface User {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  balanceCents: number;
  avatarColor: string;
}

export interface BankAccount {
  id: string;
  userId: string;
  bankName: string;
  accountLast4: string;
  routingLast4: string;
}

export interface Comment {
  id: string;
  authorId: string;
  text: string;
  createdAt: number;
}

export interface Transaction {
  id: string;
  senderId: string;
  receiverId: string;
  amountCents: number;
  note: string;
  kind: 'pay' | 'request';
  status: 'pending' | 'complete';
  createdAt: number;
  likedByMe: boolean;
  likeCount: number;
  comments: Comment[];
}

export interface AppState {
  /* ----- domain data ----- */
  users: Record<string, User>;
  bankAccounts: Record<string, BankAccount>;
  transactions: Record<string, Transaction>;
  /* `transactionOrder[tab]` holds ordered ids for that feed. Pagination
   *  appends to the array; the actual Transaction records live keyed in
   *  `transactions` so likes/comments touch one record, not a list of dupes. */
  transactionOrder: Record<FeedTab, string[]>;

  /* ----- session / view ----- */
  currentUserId: string | null;
  view: TopView;
  feedTab: FeedTab;
  selectedTransactionId: string | null;

  /* ----- auth state (FSM lives at auth.mode) ----- */
  auth: { mode: AuthMode; error?: string };
  authScreen: AuthScreenMode;
  loginForm: { username: string; password: string };
  signupForm: {
    username: string;
    password: string;
    firstName: string;
    lastName: string;
  };

  /* ----- feed search (debounce + cancel strategies live at the bindings) ----- */
  search: { query: string; results: string[] };

  /* ----- new-transaction draft (FSM lives at draft.mode) ----- */
  draft: {
    mode: NewTxMode;
    kind: 'pay' | 'request';
    recipientId: string;
    amount: string;        // string in the form; parsed at submit
    note: string;
    completedId: string | null; // tx id once 'done'
    error?: string;
    /** True if the bank-promo bonus was applied at submit time. */
    bonusApplied?: boolean;
  };

  /* ----- transaction-detail composer ----- */
  commentDraft: string;

  /* ----- bank form ----- */
  bankForm: { bankName: string; account: string; routing: string };

  /* ----- time-limited send-bonus promotion -----
   * Only the *stable* fact lives here — an absolute timestamp. The
   * remaining-time display is computed in render via a useCountdown hook
   * (see components/OfferBanner.tsx) so the per-second tick never touches
   * the store. See the data-flow concept page for the rationale. */
  offer: { expiresAt: number | null };

  /* ----- toast notifications -----
   * Stable list of facts (each notification has an `expiresAt`). The
   * auto-dismiss timer is owned per-instance by the `<Notification>`
   * component — N parallel `setTimeout`s for N visible toasts, all
   * cleaned up by component unmount. Same pattern as the offer expiry
   * watcher, scaled to a list. */
  notifications: Notification[];

  /* ----- async lifecycle ----- */
  _async: Record<string, any>;
}

export type NotificationKind = 'info' | 'success' | 'error';

export interface Notification {
  id: string;
  kind: NotificationKind;
  text: string;
  createdAt: number;
  /** Absolute timestamp; the `<Notification>` component schedules one
   *  setTimeout for `expiresAt - Date.now()` ms. */
  expiresAt: number;
}
