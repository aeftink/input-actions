import { defineBindings } from '@input-actions/core';

// The whole wizard's behaviour as data. The centrepiece is `wizard.nav`, a
// machine-rooted entry that exposes different handlers per checkout mode.
// Components reach for handlers by id — no inline action tuples in JSX.

export const appBindings = defineBindings({
  /* ---------- Wizard navigation — machine-rooted ----------
   * `useBoundActions('wizard.nav')` returns a different handler set per
   * checkout mode. The component renders only the buttons whose handlers
   * exist for the current mode, so the controls match the step automatically.
   */
  'wizard.nav': {
    machine: 'checkout',
    modes: {
      cart: {
        onNext: [['machine/transition', 'checkout', 'address']],
      },
      address: {
        onBack: [['machine/transition', 'checkout', 'cart']],
        onNext: [['machine/transition', 'checkout', 'shipping']],
      },
      shipping: {
        onBack: [['machine/transition', 'checkout', 'address']],
        onNext: [['machine/transition', 'checkout', 'payment']],
      },
      payment: {
        onBack: [['machine/transition', 'checkout', 'shipping']],
        onNext: [['machine/transition', 'checkout', 'review']],
      },
      review: {
        onBack: [['machine/transition', 'checkout', 'payment']],
        // Forward from review enters `submitting`, whose onEnter fires the
        // charge action. The async action's onSuccess / onError fields then
        // transition the machine to confirmed or failed.
        onNext: [['machine/transition', 'checkout', 'submitting']],
      },
      submitting: {
        // No controls — the in-flight charge closes the cycle via the
        // machine transitions encoded in chargeCard's onSuccess / onError.
      },
      confirmed: {
        // Manual reset before the 5-second auto-delay kicks in.
        onReset: [['action/reset']],
      },
      failed: {
        onBack: [['machine/transition', 'checkout', 'payment']],
        // Retry: re-enter `submitting`, which re-fires charge via its
        // onEnter hook. Clear the prior op slot first so the prevent
        // strategy doesn't bail.
        onRetry: [
          ['action/save', ['_async', 'charge'], undefined],
          ['machine/transition', 'checkout', 'submitting'],
        ],
      },
    },
  },

  /* ---------- Cart line item — factory ----------
   * Per-instance handlers keyed by line index. Factories only see params,
   * so the caller passes `allLines` for removal cases (filter requires the
   * full array; action/save replaces the slot atomically).
   */
  'cart.line': {
    onIncrement: (p: { index: number; currentQty: number }) => [
      [
        'action/save',
        ['cart', 'lines', String(p.index), 'qty'],
        p.currentQty + 1,
      ],
    ],
    onDecrement: (p: {
      index: number;
      currentQty: number;
      allLines: import('./types').CartLine[];
    }) => {
      if (p.currentQty <= 1) {
        return [
          [
            'action/save',
            ['cart', 'lines'],
            p.allLines.filter((_, i) => i !== p.index),
          ],
        ];
      }
      return [
        [
          'action/save',
          ['cart', 'lines', String(p.index), 'qty'],
          p.currentQty - 1,
        ],
      ];
    },
    onRemove: (p: {
      index: number;
      allLines: import('./types').CartLine[];
    }) => [
      [
        'action/save',
        ['cart', 'lines'],
        p.allLines.filter((_, i) => i !== p.index),
      ],
    ],
  },

  /* ---------- Catalog "add to cart" — factory ---------- */
  'catalog.item': {
    onAdd: (p: { itemId: string; existingIndex: number; existingQty: number }) => {
      if (p.existingIndex >= 0) {
        return [
          [
            'action/save',
            ['cart', 'lines', String(p.existingIndex), 'qty'],
            p.existingQty + 1,
          ],
        ];
      }
      return [['action/push', ['cart', 'lines'], { itemId: p.itemId, qty: 1 }]];
    },
  },

  /* ---------- Address form — flat ---------- */
  'address.name': {
    onChange: [['action/save', ['address', 'name'], 'event/target.value']],
  },
  'address.line1': {
    onChange: [['action/save', ['address', 'line1'], 'event/target.value']],
  },
  'address.city': {
    onChange: [['action/save', ['address', 'city'], 'event/target.value']],
  },
  'address.postalCode': {
    onChange: [
      ['action/save', ['address', 'postalCode'], 'event/target.value'],
    ],
  },
  'address.country': {
    onChange: [['action/save', ['address', 'country'], 'event/target.value']],
  },

  /* ---------- Shipping rate selection — factory ---------- */
  'shipping.rate': {
    onSelect: (p: { id: string }) => [
      ['action/save', ['shipping', 'selectedRateId'], p.id],
    ],
  },

  /* ---------- Payment form — flat ---------- */
  'payment.cardNumber': {
    onChange: [
      ['action/save', ['payment', 'cardNumber'], 'event/target.value'],
    ],
  },
  'payment.expiry': {
    onChange: [['action/save', ['payment', 'expiry'], 'event/target.value']],
  },
  'payment.cvv': {
    onChange: [['action/save', ['payment', 'cvv'], 'event/target.value']],
  },
});

export type AppBindings = typeof appBindings;
