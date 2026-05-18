// Domain types shared between server and client. Server functions return
// these shapes; client store holds them. Pure data — no React imports.

export type FeedTab = 'public' | 'contacts' | 'personal';

export type NewTxMode =
  | 'idle'
  | 'amount'
  | 'recipient'
  | 'review'
  | 'submitting'
  | 'done'
  | 'failed';

export type NotificationKind = 'info' | 'success' | 'error';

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

export interface PendingMessage {
  tempId: string;
  channelId: string;
  text: string;
  enqueuedAt: number;
}

export interface Notification {
  id: string;
  kind: NotificationKind;
  text: string;
  createdAt: number;
  expiresAt: number;
}

/**
 * The shape the server passes to AppProviders for store hydration. Plain
 * JSON — no functions, no references back to the server. The client
 * SimpleStore initial state is built from this.
 */
export interface InitialAppData {
  currentUser: User;
  users: Record<string, User>;
  feed: { tab: FeedTab; ids: string[]; reachedEnd: boolean };
  transactions: Record<string, Transaction>;
  bankAccounts: Record<string, BankAccount>;
  offer: { expiresAt: number | null };
}

export interface AppState {
  /* ----- domain data (hydrated from server) ----- */
  users: Record<string, User>;
  bankAccounts: Record<string, BankAccount>;
  transactions: Record<string, Transaction>;
  transactionOrder: Record<FeedTab, string[]>;

  /* ----- session (mirrored from cookie for convenience) ----- */
  currentUserId: string | null;

  /* ----- UI / view state ----- */
  feedTab: FeedTab;
  search: { query: string; results: string[] };

  /* ----- new-transaction draft (FSM at draft.mode) ----- */
  draft: {
    mode: NewTxMode;
    kind: 'pay' | 'request';
    recipientId: string;
    amount: string;
    note: string;
    completedId: string | null;
    error?: string;
    bonusApplied?: boolean;
  };

  /* ----- transaction detail composer ----- */
  commentDraft: string;

  /* ----- bank form ----- */
  bankForm: { bankName: string; account: string; routing: string };

  /* ----- offer ----- */
  offer: { expiresAt: number | null };

  /* ----- toast notifications ----- */
  notifications: Notification[];

  /* ----- async lifecycle ----- */
  _async: Record<string, any>;
}
