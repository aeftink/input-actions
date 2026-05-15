import { useBoundActions, useStore } from '@input-actions/core';
import { formatMoney, prepareCart, shallowEqualCart } from '../prepare';
import type { AppState, CatalogItem } from '../types';
import WizardNav from './WizardNav';

export default function CartStep() {
  const cart = useStore<AppState, ReturnType<typeof prepareCart>>(
    (s) => prepareCart(s),
    shallowEqualCart,
  );

  return (
    <div className="step">
      <h2>Your cart</h2>
      <CartLines />
      {!cart.isEmpty && (
        <p className="total-row">
          Subtotal <strong>{formatMoney(cart.subtotalCents)}</strong>
        </p>
      )}
      <h3 className="catalog-heading">Add more</h3>
      <CatalogGrid />
      <WizardNav />
    </div>
  );
}

function CartLines() {
  const cart = useStore<AppState, ReturnType<typeof prepareCart>>(
    (s) => prepareCart(s),
    shallowEqualCart,
  );
  // Lines snapshot for the factory bindings — needed for removal because
  // action/save replaces the array atomically.
  const lines = useStore<AppState, AppState['cart']['lines']>(
    (s) => s.cart.lines,
  );

  if (cart.isEmpty) {
    return <p className="hint">Your cart is empty. Add an item below.</p>;
  }

  return (
    <ul className="cart-lines">
      {cart.lines.map((line) => (
        <CartLineRow
          key={line.item.id + line.index}
          index={line.index}
          name={line.item.name}
          emoji={line.item.image}
          qty={line.qty}
          subtotalCents={line.subtotalCents}
          allLines={lines}
        />
      ))}
    </ul>
  );
}

function CartLineRow({
  index,
  name,
  emoji,
  qty,
  subtotalCents,
  allLines,
}: {
  index: number;
  name: string;
  emoji: string;
  qty: number;
  subtotalCents: number;
  allLines: AppState['cart']['lines'];
}) {
  // Per-instance handlers via factory binding. The factory receives params
  // at click time, so the action tuples produced depend on the current row.
  const handlers = useBoundActions('cart.line', {
    index,
    currentQty: qty,
    allLines,
  });

  return (
    <li className="cart-line">
      <span className="cart-line__emoji">{emoji}</span>
      <span className="cart-line__name">{name}</span>
      <div className="cart-line__qty">
        <button onClick={() => handlers.onDecrement?.()}>−</button>
        <span>{qty}</span>
        <button onClick={() => handlers.onIncrement?.()}>+</button>
      </div>
      <span className="cart-line__subtotal">{formatMoney(subtotalCents)}</span>
      <button
        className="cart-line__remove"
        onClick={() => handlers.onRemove?.()}
        aria-label="Remove"
      >
        ×
      </button>
    </li>
  );
}

function CatalogGrid() {
  const catalogValues = useStore<AppState, CatalogItem[]>(
    (s) => Object.values(s.catalog),
    (a, b) =>
      a.length === b.length && a.every((x, i) => x.id === b[i]?.id),
  );

  return (
    <ul className="catalog-grid">
      {catalogValues.map((item) => (
        <CatalogItemCard key={item.id} item={item} />
      ))}
    </ul>
  );
}

function CatalogItemCard({ item }: { item: CatalogItem }) {
  // `existingIndex`/`existingQty` are read at render time and passed into
  // the factory. Each click resolves with the latest snapshot.
  const lines = useStore<AppState, AppState['cart']['lines']>(
    (s) => s.cart.lines,
  );
  const existingIndex = lines.findIndex((l) => l.itemId === item.id);
  const existingQty = existingIndex >= 0 ? lines[existingIndex].qty : 0;

  const handlers = useBoundActions('catalog.item', {
    itemId: item.id,
    existingIndex,
    existingQty,
  });

  return (
    <li className="catalog-item">
      <span className="catalog-item__emoji">{item.image}</span>
      <span className="catalog-item__name">{item.name}</span>
      <span className="catalog-item__price">{formatMoney(item.price)}</span>
      <button onClick={() => handlers.onAdd?.()}>Add</button>
    </li>
  );
}
