import type {
  AppState,
  BankAccount,
  Comment,
  InitialAppData,
  Notification,
  Transaction,
  User,
} from '../types';
import { buildInitialState } from '../state';

export function makeUser(over: Partial<User> = {}): User {
  return {
    id: 'u-1',
    username: 'walter',
    firstName: 'Walter',
    lastName: 'White',
    balanceCents: 250_00,
    avatarColor: '#aaa',
    ...over,
  };
}

export function makeBank(over: Partial<BankAccount> = {}): BankAccount {
  return {
    id: 'b-1',
    userId: 'u-1',
    bankName: 'Acme Federal',
    accountLast4: '0001',
    routingLast4: '9999',
    ...over,
  };
}

export function makeComment(over: Partial<Comment> = {}): Comment {
  return {
    id: 'c-1',
    authorId: 'u-1',
    text: 'nice',
    createdAt: 1_700_000_000_000,
    ...over,
  };
}

export function makeTx(over: Partial<Transaction> = {}): Transaction {
  return {
    id: 't-1',
    senderId: 'u-1',
    receiverId: 'u-2',
    amountCents: 1_250,
    note: 'coffee',
    kind: 'pay',
    status: 'complete',
    createdAt: 1_700_000_000_000,
    likedByMe: false,
    likeCount: 0,
    comments: [],
    ...over,
  };
}

export function makeNotification(over: Partial<Notification> = {}): Notification {
  return {
    id: 'n-1',
    kind: 'info',
    text: 'hi',
    createdAt: 1_700_000_000_000,
    expiresAt: 1_700_000_005_000,
    ...over,
  };
}

export function makeInitialData(over: Partial<InitialAppData> = {}): InitialAppData {
  const me = makeUser({ id: 'u-1' });
  const other = makeUser({ id: 'u-2', username: 'skyler', firstName: 'Skyler' });
  return {
    currentUser: me,
    users: { 'u-1': me, 'u-2': other },
    feed: { tab: 'personal', ids: [], reachedEnd: false },
    transactions: {},
    bankAccounts: {},
    offer: { expiresAt: null },
    ...over,
  };
}

export function makeState(over: Partial<AppState> = {}): AppState {
  return { ...buildInitialState(makeInitialData()), ...over };
}
