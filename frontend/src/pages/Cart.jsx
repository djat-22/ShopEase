import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getCart,
  updateQuantity,
  removeFromCart,
  cartTotal,
  formatPrice
} from '../utils/cart';
import { vulnerableApi } from '../utils/vulnerableApi';

function CartPage() {
  const [items, setItems] = useState(getCart());
  const [quantityDrafts, setQuantityDrafts] = useState({});
  const [removeId, setRemoveId] = useState('');

  useEffect(() => {
    vulnerableApi.cartView().catch(() => {});
    const refresh = () => setItems(getCart());
    window.addEventListener('cart-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('cart-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  const changeQuantity = (id, quantity) => {
    setQuantityDrafts(prev => ({ ...prev, [id]: String(quantity) }));
    updateQuantity(id, Math.max(1, Number(quantity) || 1));
    vulnerableApi.cartQuantity(id, quantity).catch(() => {});
  };

  const removeItem = id => {
    removeFromCart(id);
    vulnerableApi.cartRemove(id).catch(() => {});
  };

  const subtotal = cartTotal();
  const shipping = items.length > 0 && subtotal < 50 ? 5 : 0;
  const total = subtotal + shipping;

  return (
    <div className="cart-page">
      <div className="page-header">
        <div>
          <h1>Shopping Cart</h1>
          <p className="page-subtitle">
            {items.length} item{items.length === 1 ? '' : 's'} in your cart
          </p>
        </div>
        <Link to="/products" className="btn btn-outline">Continue Shopping</Link>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <h3>Your cart is empty</h3>
          <p>Add a few products and they will show up here.</p>
          <Link to="/products" className="btn btn-primary">Browse Products</Link>
        </div>
      ) : (
        <div className="cart-container">
          <div className="cart-items">
            {items.map(item => (
              <div className="cart-item" key={item.id}>
                <img
                  src={item.image}
                  alt={item.name}
                  className="cart-item-image"
                  onError={event => {
                    event.currentTarget.onerror = null;
                    event.currentTarget.src = '/images/products/fallback.jpg';
                  }}
                />
                <div className="cart-item-info">
                  <Link to={`/product/${item.id}`} className="cart-item-name">
                    {item.name}
                  </Link>
                  <span className="cart-item-price">{formatPrice(item.price)}</span>
                </div>
                <div className="qty-control">
                  <button
                    type="button"
                    onClick={() => changeQuantity(item.id, item.quantity - 1)}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <input
                    className="form-control qty-input"
                    value={quantityDrafts[item.id] ?? String(item.quantity)}
                    onChange={event => setQuantityDrafts(prev => ({ ...prev, [item.id]: event.target.value }))}
                    onBlur={event => changeQuantity(item.id, event.target.value)}
                    aria-label="Quantity"
                  />
                  <button
                    type="button"
                    onClick={() => changeQuantity(item.id, item.quantity + 1)}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
                <strong className="cart-line-total">
                  {formatPrice(item.price * item.quantity)}
                </strong>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => removeItem(item.id)}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <aside className="cart-summary">
            <h3>Order Summary</h3>
            <form onSubmit={event => { event.preventDefault(); if (removeId.trim()) removeItem(removeId.trim()); }} className="settings-form">
              <div className="form-group">
                <label>Remove product ID</label>
                <input className="form-control" value={removeId}
                  onChange={event => setRemoveId(event.target.value)}
                  placeholder="Product ID" />
              </div>
              <button type="submit" className="btn btn-outline btn-block">Remove Item</button>
            </form>
            <div className="summary-row">
              <span>Subtotal</span>
              <span>{formatPrice(subtotal)}</span>
            </div>
            <div className="summary-row">
              <span>Shipping</span>
              <span>{shipping === 0 ? 'Free' : formatPrice(shipping)}</span>
            </div>
            <div className="summary-row total">
              <span>Total</span>
              <strong>{formatPrice(total)}</strong>
            </div>
            <Link to="/checkout" className="btn btn-primary btn-block">
              Proceed to Checkout
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}

export default CartPage;
