import { useExecuteActions, useStore } from '@input-actions/core';

interface CartItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

const SAMPLE_PRODUCTS = [
  { id: '1', name: 'Laptop', price: 999.99 },
  { id: '2', name: 'Mouse', price: 29.99 },
  { id: '3', name: 'Keyboard', price: 79.99 },
  { id: '4', name: 'Monitor', price: 299.99 },
  { id: '5', name: 'Webcam', price: 89.99 }
];

function ShoppingCart() {
  // Subscribe only to the cart slice.
  const cart = useStore<any, any>((s) => s.cart);
  const executeActions = useExecuteActions();

  // Calculate totals
  const subtotal = cart.items.reduce((sum: number, item: CartItem) => sum + (item.price * item.quantity), 0);
  const discountAmount = subtotal * (cart.discount / 100);
  const total = subtotal - discountAmount;

  const addToCart = (product: typeof SAMPLE_PRODUCTS[0]) => {
    const existingItem = cart.items.find((item: CartItem) => item.id === product.id);

    if (existingItem) {
      // Increment quantity if item already exists
      executeActions([
        ['action/save', ['cart', 'items'], cart.items.map((item: CartItem) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )]
      ]);
    } else {
      // Add new item to cart
      executeActions([
        ['action/push', ['cart', 'items'], {
          id: product.id,
          name: product.name,
          price: product.price,
          quantity: 1
        }]
      ]);
    }
  };

  const updateQuantity = (itemId: string, newQuantity: number) => {
    if (newQuantity <= 0) {
      removeFromCart(itemId);
      return;
    }

    executeActions([
      ['action/save', ['cart', 'items'], cart.items.map((item: CartItem) =>
        item.id === itemId
          ? { ...item, quantity: newQuantity }
          : item
      )]
    ]);
  };

  const removeFromCart = (itemId: string) => {
    executeActions([
      ['action/save', ['cart', 'items'], cart.items.filter((item: CartItem) => item.id !== itemId)]
    ]);
  };

  const clearCart = () => {
    executeActions([
      ['action/batch', [
        ['action/save', ['cart', 'items'], []],
        ['action/save', ['cart', 'discount'], 0]
      ]]
    ]);
  };

  return (
    <div className="cart-container">
      <h2>Shopping Cart</h2>
      <p>This demonstrates array operations and complex state updates with global state.</p>

      <div className="cart-layout">
        <div className="products-section">
          <h3>Available Products</h3>
          <div className="products-grid">
            {SAMPLE_PRODUCTS.map(product => (
              <div key={product.id} className="product-card">
                <h4>{product.name}</h4>
                <p className="price">${product.price.toFixed(2)}</p>
                <button
                  onClick={() => addToCart(product)}
                  className="button small primary"
                >
                  Add to Cart
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="cart-section">
          <div className="cart-header">
            <h3>Cart Items ({cart.items.length})</h3>
            {cart.items.length > 0 && (
              <button
                onClick={clearCart}
                className="button small secondary"
              >
                Clear Cart
              </button>
            )}
          </div>

          {cart.items.length === 0 ? (
            <div className="empty-cart">
              <p>Your cart is empty. Add some products!</p>
            </div>
          ) : (
            <>
              <div className="cart-items">
                {cart.items.map((item: CartItem) => (
                  <div key={item.id} className="cart-item">
                    <div className="item-info">
                      <h4>{item.name}</h4>
                      <p className="item-price">${item.price.toFixed(2)} each</p>
                    </div>

                    <div className="quantity-controls">
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        className="quantity-btn"
                      >
                        -
                      </button>
                      <span className="quantity">{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        className="quantity-btn"
                      >
                        +
                      </button>
                    </div>

                    <div className="item-total">
                      ${(item.price * item.quantity).toFixed(2)}
                    </div>

                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="remove-btn"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="cart-controls">
                <div className="discount-section">
                  <label>
                    Discount (%)
                    <input
                      type="number"
                      min="0"
                      max="50"
                      value={cart.discount}
                      // Clamping needs the typed number, so read it from the
                      // event here; a placeholder string can't be converted.
                      onChange={(e) => executeActions([
                        ['action/save', ['cart', 'discount'], Math.min(50, Math.max(0, Number(e.target.value) || 0))]
                      ], e)}
                      className="discount-input"
                    />
                  </label>
                </div>
              </div>

              <div className="cart-summary">
                <div className="summary-row">
                  <span>Subtotal:</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                {cart.discount > 0 && (
                  <div className="summary-row discount">
                    <span>Discount ({cart.discount}%):</span>
                    <span>-${discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="summary-row total">
                  <span>Total:</span>
                  <span>${total.toFixed(2)}</span>
                </div>

                <button
                  className="button primary checkout-btn"
                  disabled={cart.items.length === 0}
                >
                  Checkout
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ShoppingCart;
