import {
  useAsyncOperation,
  useDispatch,
  useStateMachine,
  useStore,
} from '@input-actions/core';
import type { AppState, CartItem, Order, Product } from '../store';

/**
 * Cart drives its UI off the machine mode. Each subview is the rendering
 * for one state — the machine determines which one is visible.
 */
export default function Cart() {
  const machine = useStateMachine('cart');

  return (
    <section className="panel">
      <header className="panel-header">
        <h2>Cart</h2>
        <span className={`badge badge-${machine.currentMode}`}>
          {machine.currentMode}
        </span>
      </header>

      {machine.currentMode === 'browsing' && <Browsing />}
      {machine.currentMode === 'reviewing' && <Reviewing />}
      {machine.currentMode === 'checkout' && <Checkout />}
      {machine.currentMode === 'processing' && <Processing />}
      {machine.currentMode === 'confirmed' && <Confirmation />}
    </section>
  );
}

function Browsing() {
  // Narrow subscriptions per slice — products and cart items are
  // independent, so re-renders are scoped to what changed.
  const products = useStore<AppState, Product[]>((s) => s.products);
  const items = useStore<AppState, CartItem[]>((s) => s.cart.items);
  const dispatch = useDispatch();

  const addToCart = (product: Product) => {
    const existing = items.find((i) => i.id === product.id);
    if (existing) {
      // Increment quantity. `action/save` replaces the whole array — the
      // alternative would be a per-item path, but the array shape is small
      // and replacement keeps this readable.
      const nextItems = items.map((i) =>
        i.id === product.id ? { ...i, quantity: i.quantity + 1 } : i,
      );
      dispatch(['action/save', ['cart', 'items'], nextItems]);
    } else {
      dispatch(['action/push', ['cart', 'items'], { ...product, quantity: 1 }]);
    }
  };

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <>
      <ul className="products">
        {products.map((p) => (
          <li key={p.id} className="product">
            <span className="product-name">{p.name}</span>
            <span className="product-price">${p.price}</span>
            <button onClick={() => addToCart(p)}>Add</button>
          </li>
        ))}
      </ul>
      <div className="cart-summary">
        <span>{itemCount} item{itemCount === 1 ? '' : 's'} in cart</span>
        <button
          disabled={items.length === 0}
          onClick={() => dispatch(['machine/transition', 'cart', 'reviewing'])}
        >
          Review Cart →
        </button>
      </div>
    </>
  );
}

function Reviewing() {
  const items = useStore<AppState, CartItem[]>((s) => s.cart.items);
  const dispatch = useDispatch();

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <>
      <ul className="cart-items">
        {items.map((i) => (
          <li key={i.id}>
            <span>{i.name}</span>
            <span>×{i.quantity}</span>
            <span>${i.price * i.quantity}</span>
          </li>
        ))}
      </ul>
      <div className="total">Total: ${total}</div>
      <div className="actions">
        <button onClick={() => dispatch(['machine/transition', 'cart', 'browsing'])}>
          ← Keep Shopping
        </button>
        <button onClick={() => dispatch(['machine/transition', 'cart', 'checkout'])}>
          Checkout →
        </button>
      </div>
    </>
  );
}

function Checkout() {
  const items = useStore<AppState, CartItem[]>((s) => s.cart.items);
  const dispatch = useDispatch();
  // Singular hook — auto-clears the slot when this subview unmounts (which
  // happens on every machine transition out of `checkout`).
  const order = useAsyncOperation('place-order');

  const placeOrder = () => {
    dispatch(['machine/transition', 'cart', 'processing']);
    dispatch([
      'action/async',
      'place-order',
      'placeOrder',
      {
        strategy: 'prevent',
        onError: [['machine/transition', 'cart', 'checkout']],
      },
      items,
    ]);
  };

  return (
    <>
      <p>Ready to place your order?</p>
      <ul className="cart-items">
        {items.map((i) => (
          <li key={i.id}>
            <span>{i.name}</span>
            <span>×{i.quantity}</span>
          </li>
        ))}
      </ul>
      {order.hasError && (
        <div className="error">Order failed: {order.error}</div>
      )}
      <div className="actions">
        <button onClick={() => dispatch(['machine/transition', 'cart', 'reviewing'])}>
          ← Back
        </button>
        <button onClick={placeOrder}>Place Order</button>
      </div>
    </>
  );
}

function Processing() {
  return (
    <div className="processing">
      <div className="spinner" aria-hidden />
      <p>Placing your order…</p>
    </div>
  );
}

function Confirmation() {
  const order = useStore<AppState, Order | null>((s) => s.order);
  const dispatch = useDispatch();

  return (
    <>
      <h3>Order confirmed</h3>
      <p className="order-id">#{order?.id.slice(0, 8)}</p>
      <p>Total: ${order?.total}</p>
      <button onClick={() => dispatch(['machine/transition', 'cart', 'browsing'])}>
        Continue Shopping
      </button>
    </>
  );
}
