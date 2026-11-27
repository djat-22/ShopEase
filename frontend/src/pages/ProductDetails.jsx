import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addToCart, formatPrice } from '../utils/cart';
import { isInWishlist, toggleWishlist } from '../utils/wishlist';
import { useCategories } from '../hooks/useCategories';
import { vulnerableApi, currentUserId } from '../utils/vulnerableApi';

function ProductDetailPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [saved, setSaved] = useState(false);
  const [reviews, setReviews] = useState([]);
  const [showReviews, setShowReviews] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', content: '' });
  const [reviewMessage, setReviewMessage] = useState('');
  const { nameById } = useCategories();

  useEffect(() => {
    setLoading(true);
    setError(null);
    vulnerableApi.productDetails(id)
      .then(data => {
        setProduct(data.product || null);
        setSaved(isInWishlist(id));
      })
      .catch(err => {
        setError(err.message || 'Product not found');
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleAdd = () => {
    addToCart(product);
    vulnerableApi.cartAdd(product.id, 1).catch(() => {});
    setMessage('Added to cart');
    window.setTimeout(() => setMessage(''), 2000);
  };

  const handleWishlist = () => {
    const added = toggleWishlist(product);
    if (added) vulnerableApi.wishlistAdd(product.id).catch(() => {});
    setSaved(added);
    setMessage(added ? 'Saved to wishlist' : 'Removed from wishlist');
    window.setTimeout(() => setMessage(''), 2000);
  };

  useEffect(() => {
    if (!product?.id) return;
    vulnerableApi.reviewsView(product.id)
      .then(data => setReviews(data.reviews || []))
      .catch(() => setReviews([]));
  }, [product?.id]);

  const submitReview = async event => {
    event.preventDefault();
    if (!product?.id) return;
    try {
      await vulnerableApi.reviewsAdd({
        user_id: currentUserId(),
        product_id: product.id,
        rating: Number(reviewForm.rating),
        title: reviewForm.title,
        content: reviewForm.content
      });
      setReviewMessage('Review submitted for moderation.');
      const data = await vulnerableApi.reviewsView(product.id);
      setReviews(data.reviews || []);
    } catch (err) {
      setReviewMessage(err.message || 'Could not submit review');
    }
  };

  if (loading) return <div className="loading">Loading product…</div>;

  if (error || !product) {
    return (
      <div className="product-detail">
        <div className="empty-state">
          <h3>Product not found</h3>
          <p>The product you are looking for is unavailable.</p>
          <Link to="/products" className="btn btn-primary">Back to Products</Link>
        </div>
      </div>
    );
  }

  const price = Number(product.price) || 0;
  const inStock = product.stock_quantity == null || product.stock_quantity > 0;
  const categoryName = nameById[String(product.category_id)] || 'Uncategorized';

  return (
    <div className="product-detail">
      <p className="breadcrumb">
        <Link to="/">Home</Link> / <Link to="/products">Products</Link> /{' '}
        <Link to={`/categories/${product.category_id}`}>{categoryName}</Link> /{' '}
        {product.name}
      </p>

      <div className="detail-grid">
        <div className="detail-image">
          <img
            src={`/images/products/${product.id}.jpg`}
            alt={product.name}
            onError={event => {
              event.currentTarget.onerror = null;
              event.currentTarget.src = '/images/products/fallback.jpg';
            }}
          />
        </div>

        <div className="detail-info">
          <span className="product-category">{categoryName}</span>
          <h1>{product.name}</h1>
          <p className="detail-short">
            {product.short_description || 'A quality pick from the ShopEase catalog.'}
          </p>

          <div className="detail-badges">
            {product.brand && <span className="badge">Brand: {product.brand}</span>}
            <span className="badge">SKU: {product.sku}</span>
            <span className={`badge ${inStock ? 'badge-success' : 'badge-danger'}`}>
              {inStock ? `${product.stock_quantity ?? 10} in stock` : 'Out of stock'}
            </span>
          </div>

          <div className="detail-price">{formatPrice(price)}</div>
          {product.compare_at_price && (
            <p className="detail-compare">
              Was <s>{formatPrice(product.compare_at_price)}</s>
            </p>
          )}

          <div className="detail-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAdd}
              disabled={!inStock}
            >
              {inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
            <button type="button" className="btn btn-outline" onClick={handleWishlist}>
              {saved ? '♥ Saved' : '♡ Save to Wishlist'}
            </button>
          </div>

          {message && <div className="inline-message">{message}</div>}

          <div className="detail-description">
            <h3>Description</h3>
            <p>{product.description || 'No description available.'}</p>
          </div>

          <div className="detail-description">
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setShowReviews(open => !open)}
            >
              {showReviews ? 'Hide Review' : 'Review'}
            </button>
            {showReviews && (
              <>
                <h3>Reviews ({reviews.length})</h3>
                {reviews.length === 0 ? (
                  <p>No approved reviews yet.</p>
                ) : (
                  reviews.map(review => (
                    <div className="review-item" key={review.id}>
                      <strong>{'★'.repeat(Number(review.rating) || 0)}</strong>{' '}
                      <strong>{review.title}</strong>
                      <p>{review.content}</p>
                      <small>{review.first_name} {review.last_name}</small>
                    </div>
                  ))
                )}
                <form onSubmit={submitReview} className="review-form">
                  <div className="form-group">
                    <label>Rating</label>
                    <select className="form-control" value={reviewForm.rating}
                      onChange={e => setReviewForm({ ...reviewForm, rating: e.target.value })}>
                      {[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} stars</option>)}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Title</label>
                    <input className="form-control" value={reviewForm.title}
                      onChange={e => setReviewForm({ ...reviewForm, title: e.target.value })} required />
                  </div>
                  <div className="form-group">
                    <label>Review</label>
                    <textarea className="form-control" value={reviewForm.content}
                      onChange={e => setReviewForm({ ...reviewForm, content: e.target.value })} required />
                  </div>
                  <button type="submit" className="btn btn-outline">Submit Review</button>
                  {reviewMessage && <p className="inline-message">{reviewMessage}</p>}
                </form>
              </>
            )}
          </div>

          <Link to="/cart" className="text-link">Go to cart →</Link>
        </div>
      </div>
    </div>
  );
}

export default ProductDetailPage;
