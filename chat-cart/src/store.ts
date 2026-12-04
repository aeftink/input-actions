import {
  AsyncHandlers,
  createSimpleStore,
  StateMachineDefinition,
} from '@input-actions/core';

/* ---------- Domain types ---------- */

export interface Product {
  id: string;
  name: string;
  price: number;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Message {
  id: string;
  text: string;
  sentAt: number;
}

export interface Order {
  id: string;
  items: CartItem[];
  total: number;
  placedAt: number;
}

/* ---------- App state shape ---------- */

export interface AppState {
  // Chat machine: idle | sending | error. State lives at `chat.mode` so the
  // FSM validator can find it.
  chat: { mode: 'idle' | 'sending' | 'error'; error?: string };
  messages: Message[];

  // Cart machine: drives the checkout flow.
  cart: {
    mode: 'browsing' | 'reviewing' | 'checkout' | 'processing' | 'confirmed';
    items: CartItem[];
    error?: string;
  };

  products: Product[];
  order: Order | null;

  // Reserved slice for async op metadata. Required for Redux/Zustand
  // adapters; SimpleStore would create it lazily, but explicit is clearer.
  _async: Record<string, unknown>;
}

const initialState: AppState = {
  chat: { mode: 'idle' },
  messages: [],
  cart: { mode: 'browsing', items: [] },
  products: [
    { id: 'p1', name: 'Widget', price: 10 },
    { id: 'p2', name: 'Gadget', price: 25 },
    { id: 'p3', name: 'Gizmo', price: 5 },
  ],
  order: null,
  _async: {},
};

/* ---------- State machines ---------- */

export const chatMachine: StateMachineDefinition = {
  name: 'chat',
  initialState: 'idle',
  states: {
    idle: { allowedTransitions: ['sending'] },
    sending: { allowedTransitions: ['idle', 'error'] },
    error: { allowedTransitions: ['sending', 'idle'] },
  },
};

export const cartMachine: StateMachineDefinition = {
  name: 'cart',
  initialState: 'browsing',
  states: {
    browsing: { allowedTransitions: ['reviewing'] },
    reviewing: { allowedTransitions: ['browsing', 'checkout'] },
    checkout: { allowedTransitions: ['reviewing', 'processing'] },
    processing: { allowedTransitions: ['confirmed', 'checkout'] },
    confirmed: {
      allowedTransitions: ['browsing'],
      // onEnter hook fires every time we land in `confirmed`. The order has
      // already been saved via the handler's successActions, so it's safe
      // to wipe the cart here.
      onEnter: [['action/save', ['cart', 'items'], []]],
    },
  },
};

/* ---------- Async handlers ---------- */

// Cancellable delay — respects the AbortSignal the executor passes.
function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(t);
      reject(new Error('aborted'));
    });
  });
}

export const asyncHandlers: AsyncHandlers = {
  sendMessage: async (text: string, opts: { signal: AbortSignal }) => {
    await delay(600, opts.signal);
    // 15% chance of failure to exercise the error path.
    if (Math.random() < 0.15) {
      throw new Error('Server unavailable');
    }
    const message: Message = {
      id: crypto.randomUUID(),
      text,
      sentAt: Date.now(),
    };
    // Normalize: don't leave `data` in _async as the source of truth — push
    // into the domain shape (`messages`) and transition the machine.
    return {
      data: message,
      successActions: [
        ['action/push', ['messages'], message],
        ['machine/transition', 'chat', 'idle'],
      ],
    };
  },

  placeOrder: async (items: CartItem[], opts: { signal: AbortSignal }) => {
    await delay(1000, opts.signal);
    if (items.length === 0) {
      throw new Error('Cart is empty');
    }
    const order: Order = {
      id: crypto.randomUUID(),
      items,
      total: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
      placedAt: Date.now(),
    };
    return {
      data: order,
      successActions: [
        ['action/save', ['order'], order],
        ['machine/transition', 'cart', 'confirmed'],
      ],
    };
  },
};

/* ---------- Store ---------- */

export const store = createSimpleStore<AppState>(initialState);
