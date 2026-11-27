import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { vulnerableApi, currentUserId } from '../utils/vulnerableApi';
import { formatPrice } from '../utils/cart';

function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [trackResult, setTrackResult] = useState(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState('');

  useEffect(() => {
    vulnerableApi.orderHistory(currentUserId())
      .then(data => setOrders(data.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  const viewOrder = async orderId => {
    setSelectedId(orderId);
    setTrackLoading(true);
    setTrackError('');
    setTrackResult(null);
    try {
      const data = await vulnerableApi.orderTrack(orderId);
      setTrackResult(data.order || null);
      if (!data.order) setTrackError('Order not found.');
    } catch (err) {
      setTrackError(err.message || 'Could not load order details');
    } finally {
      setTrackLoading(false);
    }
  };

  return (
    <div className="orders-page">
      <div className="page-header">
        <div>
          <h1>Your Orders</h1>
          <p className="page-subtitle">Track and review your past purchases.</p>
        </div>
        <Link to="/products" className="btn btn-outline">Shop Again</Link>
      </div>

      {error && <div className="error">{error}</div>}
      {loading && <div className="loading">Loading orders…</div>}

      {!loading && orders.length === 0 && (
        <div className="empty-state">
          <h3>No orders yet</h3>
          <p>Once you complete a checkout, your orders will appear here.</p>
          <Link to="/products" className="btn btn-primary">Start Shopping</Link>
        </div>
      )}

      {!loading && orders.length > 0 && (
        <div className="panel">
          <p className="page-subtitle">Click an order to view its tracking details.</p>
          <table className="admin-table">
            <thead>
              <tr><th>Order</th><th>Status</th><th>Total</th><th>Date</th><th>Payment</th></tr>
            </thead>
            <tbody>
              {orders.map(order => (
                <tr key={order.id} className={String(selectedId) === String(order.id) ? 'selected' : ''}
                  onClick={() => viewOrder(order.id)} style={{ cursor: 'pointer' }}>
                  <td>{order.order_number}</td>
                  <td>{order.status}</td>
                  <td>{formatPrice(order.total_amount)}</td>
                  <td>{order.created_at ? new Date(order.created_at).toLocaleString() : '—'}</td>
                  <td>{order.payment_status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedId && (
        <div className="panel">
          <h2>Order details</h2>
          {trackLoading && <div className="loading">Loading order…</div>}
          {trackError && <div className="error">{trackError}</div>}
          {!trackLoading && !trackError && trackResult && (
            <div className="detail-list">
              <div className="detail-row"><span>Order</span><strong>{trackResult.order_number || trackResult.id}</strong></div>
              <div className="detail-row"><span>Status</span><strong>{trackResult.status || '—'}</strong></div>
              <div className="detail-row"><span>Tracking #</span><strong>{trackResult.tracking_number || '—'}</strong></div>
              <div className="detail-row"><span>Shipped</span><strong>{trackResult.shipped_at ? new Date(trackResult.shipped_at).toLocaleString() : '—'}</strong></div>
              <div className="detail-row"><span>Delivered</span><strong>{trackResult.delivered_at ? new Date(trackResult.delivered_at).toLocaleString() : '—'}</strong></div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default OrdersPage;
