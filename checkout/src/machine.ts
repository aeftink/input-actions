import type { StateMachineDefinition } from '@input-actions/core';
import type { AppState } from './types';

// The checkout state chart. Every step is a mode; allowed transitions
// enforce forward / backward navigation; invariants gate entry on data
// validity from the *previous* step; onEnter hooks fetch async data the
// next step needs.
//
//     cart ──→ address ──→ shipping ──→ payment ──→ review ──→ submitting
//      ↑          ↑           ↑           ↑           ↑              │
//      └──────────┴───────────┴───────────┴───────────┘              │
//                       ←─── (back)                                  │
//                                                                    ↓
//                                          payment ←── failed ←── submitting
//                                                                    │
//                                                                    ↓
//                                                              confirmed ─→ cart (after 5s)
//
// Invariant placement matters: the validator runs the invariant on the
// *target* of a transition. So "address must be valid before shipping" is
// expressed by putting the address-valid invariant on `shipping`, not on
// `address`. Putting it on `address` would block entering address until
// address is already filled — a logical contradiction.
//
// Key library features showcased:
//   - invariants on `address`, `shipping`, `payment`, `review` gate forward
//     transitions only when the previous step's data is complete
//   - onEnter on `shipping` fetches shipping rates async (prevent strategy)
//   - onEnter on `review` calculates tax
//   - onEnter on `submitting` charges the card (prevent strategy); the async
//     action's onSuccess / onError transition the machine to confirmed /
//     failed without any useEffect listening to the op
//   - onEnter on `confirmed` schedules an auto-reset back to `cart` after
//     5 seconds using `machine/delay`

export const checkoutMachine: StateMachineDefinition = {
  name: 'checkout',
  initialState: 'cart',
  states: {
    cart: {
      allowedTransitions: ['address'],
      // `cart` is the reset / initial state. Always enterable; no invariant.
    },

    address: {
      allowedTransitions: ['cart', 'shipping'],
      // Gate from cart: the cart must be non-empty.
      invariants: (state: AppState) =>
        isCartNonEmpty(state) ? null : 'Cart is empty',
    },

    shipping: {
      allowedTransitions: ['address', 'payment'],
      onEnter: [
        // Strategy: prevent. Re-entering shipping (e.g. via back) without
        // an in-flight request will refetch; while one is in flight,
        // duplicates are dropped.
        [
          'action/async',
          'fetch-rates',
          'fetchShippingRates',
          { strategy: 'prevent' },
        ],
      ],
      // Gate from address: the address must be valid.
      invariants: (state: AppState) =>
        isAddressValid(state) ? null : 'Address incomplete',
    },

    payment: {
      allowedTransitions: ['shipping', 'review', 'submitting'],
      // Gate from shipping: a rate must be selected.
      invariants: (state: AppState) =>
        state.shipping.selectedRateId ? null : 'Pick a shipping option',
    },

    review: {
      allowedTransitions: ['payment', 'submitting'],
      onEnter: [
        ['action/async', 'calculate-tax', 'calculateTax', { strategy: 'allow' }],
      ],
      // Gate from payment: card details must be valid.
      invariants: (state: AppState) =>
        isPaymentValid(state) ? null : 'Card details incomplete',
    },

    submitting: {
      allowedTransitions: ['confirmed', 'failed'],
      onEnter: [
        // The action's onSuccess / onError fields transition the machine.
        // No effect listening to the async op — the action graph closes
        // the loop.
        // The options object (and with it onSuccess / onError) is read only
        // by plain `action/async`, so the strategy goes inside it.
        [
          'action/async',
          'charge',
          'chargeCard',
          {
            strategy: 'prevent',
            onSuccess: [['machine/transition', 'checkout', 'confirmed']],
            onError: [['machine/transition', 'checkout', 'failed']],
          },
        ],
      ],
    },

    confirmed: {
      allowedTransitions: ['cart'],
      onEnter: [
        // Auto-reset back to the cart 5 seconds after landing on the
        // confirmation screen. The provider tracks the timer and clears
        // it on unmount.
        [
          'machine/delay',
          'checkout',
          'cart',
          5000,
          [['action/reset']],
        ],
      ],
    },

    failed: {
      allowedTransitions: ['payment', 'submitting'],
    },
  },
};

/* ---------- Validators used by invariants and the UI ---------- */

export function isAddressValid(state: AppState): boolean {
  const a = state.address;
  return !!(a.name.trim() && a.line1.trim() && a.city.trim() && a.postalCode.trim());
}

export function isPaymentValid(state: AppState): boolean {
  const p = state.payment;
  return !!(
    p.cardNumber.replace(/\s/g, '').length >= 12 &&
    /^\d{2}\/\d{2}$/.test(p.expiry) &&
    /^\d{3,4}$/.test(p.cvv)
  );
}

export function isCartNonEmpty(state: AppState): boolean {
  return state.cart.lines.length > 0;
}
