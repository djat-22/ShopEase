import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { getCart, cartTotal, clearCart, formatPrice } from '../utils/cart';
import { vulnerableApi } from '../utils/vulnerableApi';

function CheckoutPage() {
  const [items] = useState(getCart());
  const [placed, setPlaced] = useState(false);
  const [form, setForm] = useState({
    email: '',
    first_name: '',
    last_name: '',
    address_line1: '',
    city: '',
    state: '',
    postal_code: '',
    country: 'USA'
  });
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [couponCode, setCouponCode] = useState('');
  const [coupon, setCoupon] = useState(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const subtotal = cartTotal();
  const shipping = items.length > 0 && subtotal < 50 ? 5 : 0;
  const tax = 0;
  const discount = coupon
    ? coupon.type === 'percentage'
      ? subtotal * (Number(coupon.value) / 100)
      : Number(coupon.value)
    : 0;
  const total = Math.max(0, subtotal - discount + shipping + tax);

  const update = field => event => {
    setForm({ ...form, [field]: event.target.value });
  };

  const validateCoupon = async () => {
    if (!couponCode.trim()) return;
    try {
      const data = await vulnerableApi.couponValidate(couponCode.trim());
      setCoupon(data.coupon);
      setCouponMessage(`Coupon applied: ${data.coupon.code}`);
    } catch (err) {
      setCoupon(null);
      setCouponMessage(err.message || 'Invalid coupon code');
    }
  };

  const handleCheckout = async event => {
    event.preventDefault();
    if (items.length === 0 || submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await vulnerableApi.checkout({
        billing_address: {
          ...form,
          total: subtotal,
          discount,
          shipping,
          tax
        },
        payment_method: paymentMethod,
        coupon_code: couponCode || null
      });
      clearCart();
      setPlaced(true);
    } catch (err) {
      setError(err.message || 'Checkout failed');
    } finally {
      setSubmitting(false);
    }
  };

  if (placed) {
    return (
      <div className="checkout-page">
        <div className="empty-state">
          <h1>Order placed!</h1>
          <p>Thanks for shopping with ShopEase. Your order is being processed.</p>
          <div className="hero-actions">
            <Link to="/orders" className="btn btn-primary">View Orders</Link>
            <Link to="/products" className="btn btn-outline">Keep Shopping</Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <div className="empty-state">
          <h3>Your cart is empty</h3>
          <p>Add products before checking out.</p>
          <Link to="/products" className="btn btn-primary">Browse Products</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="page-header">
        <div>
          <h1>Checkout</h1>
          <p className="page-subtitle">Complete your order in a few steps.</p>
        </div>
        <Link to="/cart" className="btn btn-outline">Back to Cart</Link>
      </div>

      <form className="checkout-grid" onSubmit={handleCheckout}>
        <div className="checkout-form">
          <section className="form-section">
            <h3>1. Contact</h3>
            <div className="form-group">
              <label>Email</label>
              <input type="email" className="form-control" value={form.email}
                onChange={update('email')} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>First name</label>
                <input type="text" className="form-control" value={form.first_name}
                  onChange={update('first_name')} required />
              </div>
              <div className="form-group">
                <label>Last name</label>
                <input type="text" className="form-control" value={form.last_name}
                  onChange={update('last_name')} required />
              </div>
            </div>
          </section>

          <section className="form-section">
            <h3>2. Shipping address</h3>
            <div className="form-group">
              <label>Address</label>
              <input type="text" className="form-control" value={form.address_line1}
                onChange={update('address_line1')} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>City</label>
                <input type="text" className="form-control" value={form.city}
                  onChange={update('city')} required />
              </div>
              <div className="form-group">
                <label>State</label>
                <input type="text" className="form-control" value={form.state}
                  onChange={update('state')} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Postal code</label>
                <input type="text" className="form-control" value={form.postal_code}
                  onChange={update('postal_code')} required />
              </div>
              <div className="form-group">
                <label>Country</label>
                <input type="text" className="form-control" value={form.country}
                  onChange={update('country')} required />
              </div>
            </div>
          </section>

          <section className="form-section">
            <h3>3. Payment & coupon</h3>
            <div className="form-group">
              <label>Payment method</label>
              <select className="form-control" value={paymentMethod}
                onChange={event => setPaymentMethod(event.target.value)}>
                <option value="credit_card">Credit Card</option>
                <option value="debit_card">Debit Card</option>
                <option value="paypal">PayPal</option>
                <option value="bank_transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="form-group">
              <label>Coupon code</label>
              <input type="text" className="form-control" value={couponCode}
                onChange={event => setCouponCode(event.target.value)}
                placeholder="Enter coupon code" />
              <button type="button" className="btn btn-outline" onClick={validateCoupon}>
                Apply Coupon
              </button>
              {couponMessage && <p className="inline-message">{couponMessage}</p>}
            </div>
          </section>
        </div>

        <aside className="checkout-summary">
          <h3>Order summary</h3>
          <div className="summary-items">
            {items.map(item => (
              <div className="summary-item" key={item.id}>
                <span>{item.name} × {item.quantity}</span>
                <span>{formatPrice(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="summary-row">
            <span>Shipping</span>
            <span>{shipping === 0 ? 'Free' : formatPrice(shipping)}</span>
          </div>
          <div className="summary-row">
            <span>Discount</span>
            <span>{formatPrice(discount)}</span>
          </div>
          <div className="summary-row total">
            <span>Total</span>
            <strong>{formatPrice(total)}</strong>
          </div>
          {error && <div className="error">{error}</div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
            {submitting ? 'Placing Order…' : 'Place Order'}
          </button>
        </aside>
      </form>
    </div>
  );
}

export default CheckoutPage;
