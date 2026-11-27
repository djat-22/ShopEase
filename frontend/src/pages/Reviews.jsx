import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { currentUserId, vulnerableApi } from '../utils/vulnerableApi';

function ReviewsPage() {
  const [products, setProducts] = useState([]);
  const [productId, setProductId] = useState('');
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', content: '' });
  const [reviewMessage, setReviewMessage] = useState('');
  const [replayId, setReplayId] = useState('');
  const [replayResult, setReplayResult] = useState('');

  useEffect(() => {
    vulnerableApi.productList({ limit: 100 })
      .then(data => setProducts(data.products || []))
      .catch(() => setProducts([]));
  }, []);

  useEffect(() => {
    if (!productId) return;
    setLoading(true);
    vulnerableApi.reviewsView(productId)
      .then(data => setReviews(data.reviews || []))
      .catch(() => setReviews([]))
      .finally(() => setLoading(false));
  }, [productId]);

  const submitReview = async event => {
    event.preventDefault();
    if (!productId) return;
    try {
      await vulnerableApi.reviewsAdd({
        user_id: currentUserId(),
        product_id: productId,
        rating: Number(reviewForm.rating),
        title: reviewForm.title,
        content: reviewForm.content
      });
      setReviewMessage('Review submitted.');
      const data = await vulnerableApi.reviewsView(productId);
      setReviews(data.reviews || []);
    } catch (err) {
      setReviewMessage(err.message || 'Could not submit review');
    }
  };

  const replayReview = async event => {
    event.preventDefault();
    if (!replayId.trim()) return;
    try {
      const data = await vulnerableApi.reviewSecondOrder(replayId.trim());
      setReplayResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setReplayResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  return (
    <div className="reviews-page">
      <div className="page-header">
        <div>
          <h1>Product Reviews</h1>
          <p className="page-subtitle">See what shoppers are saying.</p>
        </div>
        <Link to="/products" className="btn btn-outline">Browse Products</Link>
      </div>

      <div className="panel">
        <div className="form-group">
          <label>Product</label>
          <select className="form-control" value={productId}
            onChange={e => setProductId(e.target.value)}>
            <option value="">Select a product</option>
            {products.map(product => (
              <option key={product.id} value={product.id}>{product.name}</option>
            ))}
          </select>
        </div>
        {loading && <div className="loading">Loading reviews…</div>}
        {!loading && productId && reviews.length === 0 && <p>No approved reviews yet.</p>}
        {!loading && reviews.map(review => (
          <div className="review-item" key={review.id}>
            <strong>{'★'.repeat(Number(review.rating) || 0)} {review.title}</strong>
            <p>{review.content}</p>
            <small>{review.first_name} {review.last_name}</small>
          </div>
        ))}
        {!productId && (
          <div className="empty-state soft">
            <h3>Pick a product to read its reviews</h3>
            <p>You can also submit a review on each product detail page.</p>
            <Link to="/products" className="btn btn-primary">View Products</Link>
          </div>
        )}
      </div>

      {productId && (
        <section className="panel">
          <h2>Write a review</h2>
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
        </section>
      )}

      <section className="panel">
        <h2>Replay stored review</h2>
        <form onSubmit={replayReview} className="search-form">
          <input className="form-control" value={replayId}
            onChange={event => setReplayId(event.target.value)}
            placeholder="Review ID" />
          <button type="submit" className="btn btn-outline">Replay Review</button>
        </form>
        {replayResult && <pre className="inline-message">{replayResult}</pre>}
      </section>
    </div>
  );
}

export default ReviewsPage;
