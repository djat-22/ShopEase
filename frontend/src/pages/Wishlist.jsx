import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getWishlist, removeFromWishlist } from '../utils/wishlist';
import { addToCart, formatPrice } from '../utils/cart';
import { vulnerableApi } from '../utils/vulnerableApi';

function WishlistPage() {
  const [items, setItems] = useState(getWishlist());

  useEffect(() => {
    vulnerableApi.wishlistView().catch(() => {});
    const refresh = () => setItems(getWishlist());
    window.addEventListener('wishlist-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('wishlist-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <div className="wishlist-page">
      <div className="page-header">
        <div>
          <h1>Wishlist</h1>
          <p className="page-subtitle">Products you have saved for later.</p>
        </div>
        <Link to="/products" className="btn btn-outline">Browse Products</Link>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <h3>Your wishlist is empty</h3>
          <p>Open a product and tap “Save to Wishlist”.</p>
          <Link to="/products" className="btn btn-primary">Find Products</Link>
        </div>
      ) : (
        <div className="product-grid">
          {items.map(item => (
            <div className="product-card" key={item.id}>
              <Link to={`/product/${item.id}`} className="product-card-link">
                <div className="product-image">
                  <img
                    src={item.image}
                    alt={item.name}
                    onError={event => {
                      event.currentTarget.onerror = null;
                      event.currentTarget.src = '/images/products/fallback.jpg';
                    }}
                  />
                </div>
                <div className="product-info">
                  <h3 className="product-name">{item.name}</h3>
                  <div className="product-meta">
                    <span className="product-price">{formatPrice(item.price)}</span>
                  </div>
                </div>
              </Link>
              <div className="product-actions">
                <button
                  type="button"
                  className="btn btn-primary product-add"
                  onClick={() => addToCart(item)}
                >
                  Add to Cart
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    removeFromWishlist(item.id);
                    vulnerableApi.wishlistRemove(item.id).catch(() => {});
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default WishlistPage;
