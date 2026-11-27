import React from 'react';
import { Link } from 'react-router-dom';
import { addToCart, formatPrice } from '../utils/cart';
import { vulnerableApi } from '../utils/vulnerableApi';

function ProductCard({ product, categoryName, onAdd }) {
  const price = Number(product.price) || 0;
  const inStock = product.stock_quantity == null || product.stock_quantity > 0;

  const handleAdd = () => {
    addToCart(product);
    vulnerableApi.cartAdd(product.id, 1).catch(() => {
      // Local cart remains usable if the lab API has no active cart session.
    });
    if (onAdd) onAdd(product);
  };

  return (
    <div className="product-card">
      <Link to={`/product/${product.id}`} className="product-card-link">
        <div className="product-image">
          <img
            src={`/images/products/${product.id}.jpg`}
            alt={product.name}
            loading="lazy"
            onError={event => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = '/images/products/fallback.jpg';
            }}
          />
        </div>
        <div className="product-info">
          <span className="product-category">
            {categoryName || product.category_name || 'Uncategorized'}
          </span>
          <h3 className="product-name">{product.name}</h3>
          <p className="product-description">
            {product.short_description ||
              product.description ||
              'No description available.'}
          </p>
          <div className="product-meta">
            <span className="product-price">{formatPrice(price)}</span>
            <span className={`stock ${inStock ? 'in-stock' : 'out-stock'}`}>
              {inStock
                ? `${product.stock_quantity ?? 10} in stock`
                : 'Out of stock'}
            </span>
          </div>
        </div>
      </Link>
      <div className="product-actions">
        <button
          type="button"
          className="btn btn-primary product-add"
          onClick={handleAdd}
          disabled={!inStock}
        >
          {inStock ? 'Add to Cart' : 'Out of Stock'}
        </button>
        <Link to={`/product/${product.id}`} className="btn btn-outline">
          Details
        </Link>
      </div>
    </div>
  );
}

export default ProductCard;
