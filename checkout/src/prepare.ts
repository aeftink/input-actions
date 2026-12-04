import type { AppState, CartLine, CatalogItem } from './types';
import {
  computeShippingCost,
  computeSubtotal,
  computeTotal,
} from './handlers';
import { isAddressValid, isCartNonEmpty, isPaymentValid } from './machine';

// Pure derivations from state — components read these via useStore selectors
// and never compute their own conditional logic.

export interface CartLineView {
  index: number;
  item: CatalogItem;
  qty: number;
  subtotalCents: number;
}

export interface CartView {
  lines: CartLineView[];
  subtotalCents: number;
  isEmpty: boolean;
}

export function prepareCart(state: AppState): CartView {
  const lines: CartLineView[] = state.cart.lines.map((line, index) => {
    const item = state.catalog[line.itemId];
    return {
      index,
      item,
      qty: line.qty,
      subtotalCents: (item?.price ?? 0) * line.qty,
    };
  });
  return {
    lines,
    subtotalCents: computeSubtotal(state),
    isEmpty: !isCartNonEmpty(state),
  };
}

export interface TotalsView {
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
}

export function prepareTotals(state: AppState): TotalsView {
  return {
    subtotalCents: computeSubtotal(state),
    shippingCents: computeShippingCost(state),
    taxCents: state.taxCents,
    totalCents: computeTotal(state),
  };
}

export interface WizardGateView {
  canAdvance: boolean;
  blockerMessage?: string;
}

/** Forward-button state per mode. Disables advance when prereqs aren't met. */
export function prepareWizardGate(state: AppState): WizardGateView {
  const mode = state.checkout.mode;
  switch (mode) {
    case 'cart':
      return state.cart.lines.length > 0
        ? { canAdvance: true }
        : { canAdvance: false, blockerMessage: 'Add an item to continue.' };
    case 'address':
      return isAddressValid(state)
        ? { canAdvance: true }
        : { canAdvance: false, blockerMessage: 'Fill all required fields.' };
    case 'shipping':
      return state.shipping.selectedRateId
        ? { canAdvance: true }
        : { canAdvance: false, blockerMessage: 'Pick a shipping option.' };
    case 'payment':
      return isPaymentValid(state)
        ? { canAdvance: true }
        : { canAdvance: false, blockerMessage: 'Card details incomplete.' };
    case 'review':
      return { canAdvance: true };
    default:
      return { canAdvance: false };
  }
}

export function formatMoney(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** Comparators kept here so selectors can reuse them — array selectors need
 *  shallow equality to avoid re-rendering on every dispatch. */
export function shallowEqualCart(a: CartView, b: CartView): boolean {
  if (a.subtotalCents !== b.subtotalCents) return false;
  if (a.isEmpty !== b.isEmpty) return false;
  if (a.lines.length !== b.lines.length) return false;
  for (let i = 0; i < a.lines.length; i++) {
    const x = a.lines[i];
    const y = b.lines[i];
    if (
      x.index !== y.index ||
      x.qty !== y.qty ||
      x.item?.id !== y.item?.id ||
      x.subtotalCents !== y.subtotalCents
    )
      return false;
  }
  return true;
}

export function shallowEqualLines(a: CartLine[], b: CartLine[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].itemId !== b[i].itemId || a[i].qty !== b[i].qty) return false;
  }
  return true;
}
