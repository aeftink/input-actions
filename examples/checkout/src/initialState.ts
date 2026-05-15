import type { AppState, CatalogItem } from './types';

const catalogItems: CatalogItem[] = [
  { id: 'tee', name: 'Cotton T-shirt', price: 2500, image: '👕' },
  { id: 'mug', name: 'Enamel Mug', price: 1500, image: '☕' },
  { id: 'cap', name: 'Snapback Cap', price: 2000, image: '🧢' },
  { id: 'bag', name: 'Tote Bag', price: 1800, image: '👜' },
];

export const initialState: AppState = {
  catalog: Object.fromEntries(catalogItems.map((i) => [i.id, i])),
  cart: {
    // Seed a couple of items so the demo opens on a non-empty cart and the
    // happy path doesn't require shopping before checkout.
    lines: [
      { itemId: 'tee', qty: 1 },
      { itemId: 'mug', qty: 2 },
    ],
  },
  address: {
    name: '',
    line1: '',
    city: '',
    postalCode: '',
    country: 'US',
  },
  shipping: {
    rates: [],
    selectedRateId: '',
  },
  payment: {
    cardNumber: '',
    expiry: '',
    cvv: '',
  },
  taxCents: 0,
  checkout: { mode: 'cart' },
  _async: {},
};
