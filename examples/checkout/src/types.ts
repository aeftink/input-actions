// Domain types for the checkout example. The CheckoutMode union below
// matches the FSM's state keys 1:1 — TypeScript catches typos in dispatch
// targets.

export type CheckoutMode =
  | 'cart'
  | 'address'
  | 'shipping'
  | 'payment'
  | 'review'
  | 'submitting'
  | 'confirmed'
  | 'failed';

export interface CatalogItem {
  id: string;
  name: string;
  price: number;        // cents
  image: string;        // emoji
}

export interface CartLine {
  itemId: string;
  qty: number;
}

export interface AddressFields {
  name: string;
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface PaymentFields {
  cardNumber: string;   // last 4 stored for review; UI masks the rest
  expiry: string;       // MM/YY
  cvv: string;
}

export interface ShippingRate {
  id: string;
  label: string;
  amountCents: number;
  estDays: string;
}

export interface Order {
  id: string;
  totalCents: number;
  placedAt: number;
}

export interface AppState {
  catalog: Record<string, CatalogItem>;
  cart: { lines: CartLine[] };
  address: AddressFields;
  shipping: {
    rates: ShippingRate[];
    selectedRateId: string;
  };
  payment: PaymentFields;
  taxCents: number;
  order?: Order;
  paymentError?: string;
  checkout: { mode: CheckoutMode; error?: string };
  _async: Record<string, any>;
}
