import type { Action, AsyncHandlers, Store } from '@input-actions/core';
import type { AppState, Order, ShippingRate } from './types';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Mock backend. Latency is intentional — gives the UI a real "loading"
// state to render. The charge handler fails 1 in 3 attempts so the failed
// → payment recovery path is visible without much clicking.

const SHIPPING_RATES: ShippingRate[] = [
  { id: 'standard', label: 'Standard',    amountCents: 500,  estDays: '5–7 business days' },
  { id: 'express',  label: 'Express',     amountCents: 1500, estDays: '2–3 business days' },
  { id: 'overnight', label: 'Overnight',  amountCents: 3500, estDays: 'Next business day' },
];

const TAX_RATE = 0.07;

let orderSeq = 1000;

export function createAsyncHandlers(store: Store<AppState>): AsyncHandlers {
  const getState = () => store.getState();
  const dispatch = (a: Action) => store.dispatch(a);

  return {
    /** Fetch available shipping rates. Strategy: prevent (no duplicate fetches). */
    fetchShippingRates: async (_opts: { signal: AbortSignal }) => {
      await sleep(700);
      dispatch(['action/save', ['shipping', 'rates'], SHIPPING_RATES]);
      // Pre-select cheapest so the invariant doesn't immediately block.
      if (!getState().shipping.selectedRateId) {
        dispatch(['action/save', ['shipping', 'selectedRateId'], SHIPPING_RATES[0].id]);
      }
      return SHIPPING_RATES;
    },

    /** Calculate tax based on subtotal. Strategy: allow. */
    calculateTax: async (_opts: { signal: AbortSignal }) => {
      await sleep(400);
      const state = getState();
      const subtotal = computeSubtotal(state);
      const tax = Math.round(subtotal * TAX_RATE);
      dispatch(['action/save', ['taxCents'], tax]);
      return tax;
    },

    /**
     * Charge the card. Strategy: prevent (no double-submit). Throws ~1/3
     * of the time so the failed → payment recovery path is visible. The
     * machine listens via the action's onSuccess / onError fields — no
     * effect needed.
     */
    chargeCard: async (_opts: { signal: AbortSignal }): Promise<Order> => {
      await sleep(1200);

      if (Math.random() < 0.33) {
        dispatch(['action/save', ['paymentError'], 'Card declined — please try again.']);
        throw new Error('Card declined');
      }

      const state = getState();
      const totalCents = computeTotal(state);
      const order: Order = {
        id: `ord-${++orderSeq}`,
        totalCents,
        placedAt: Date.now(),
      };
      dispatch(['action/save', ['order'], order]);
      dispatch(['action/save', ['paymentError'], undefined]);
      return order;
    },
  };
}

/* ---------- Pure derivations exposed for prepareUIData ---------- */

export function computeSubtotal(state: AppState): number {
  return state.cart.lines.reduce((sum, line) => {
    const item = state.catalog[line.itemId];
    return item ? sum + item.price * line.qty : sum;
  }, 0);
}

export function computeShippingCost(state: AppState): number {
  const rate = state.shipping.rates.find(
    (r) => r.id === state.shipping.selectedRateId,
  );
  return rate?.amountCents ?? 0;
}

export function computeTotal(state: AppState): number {
  return computeSubtotal(state) + computeShippingCost(state) + state.taxCents;
}
