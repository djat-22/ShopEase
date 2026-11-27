import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { currentUserId, vulnerableApi } from '../utils/vulnerableApi';
import { storefrontLink } from '../utils/challengeLinks';

function AdminDashboard() {
  const userId = currentUserId();
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ products: 0, users: 0, orders: 0 });
  const [restFilters, setRestFilters] = useState('{}');
  const [restUsername, setRestUsername] = useState('a');
  const [restOrderId, setRestOrderId] = useState('1');
  const [nestedFilters, setNestedFilters] = useState('{"category":"1"}');
  const [metadataCategory, setMetadataCategory] = useState('shopease_lab');
  const [dbmsQuery, setDbmsQuery] = useState('COUNT(*) FROM products');
  const [toolResult, setToolResult] = useState('');

  useEffect(() => {
    vulnerableApi.restProducts('{}')
      .then(data => setCounts(prev => ({ ...prev, products: data.products?.length || 0 })))
      .catch(() => {});
    vulnerableApi.adminUsers('%')
      .then(data => setCounts(prev => ({ ...prev, users: (data.users || []).filter(u => /^\d+$/.test(String(u.id))).length })))
      .catch(() => {});
    vulnerableApi.restOrders('1')
      .then(data => setCounts(prev => ({ ...prev, orders: data.orders?.length || 0 })))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/challenges/catalog')
      .then(res => res.json())
      .then(data => {
        setChallenges(data.catalog || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [userId]);

  const run = async fn => {
    try {
      const data = await fn();
      setToolResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setToolResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  return (
    <div className="admin-dashboard">
      <div className="page-header">
        <div>
          <h1>Admin Overview</h1>
          <p className="page-subtitle">A quick snapshot of the store.</p>
        </div>
        <Link to="/admin" className="btn btn-outline">Manage Users</Link>
      </div>

      <div className="stat-grid">
        <Link to="/products" className="stat-card">
          <span>Products</span>
          <strong>{counts.products}</strong>
        </Link>
        <Link to="/orders" className="stat-card">
          <span>Orders</span>
          <strong>{counts.orders}</strong>
        </Link>
        <Link to="/admin" className="stat-card">
          <span>Users</span>
          <strong>{counts.users}</strong>
        </Link>
        <Link to="/admin/dashboard" className="stat-card">
          <span>Challenges</span>
          <strong>{challenges.length}</strong>
        </Link>
      </div>

      <section className="panel">
        <h2>Store tools</h2>
        <div className="admin-tools-grid">
          <form onSubmit={e => { e.preventDefault(); run(() => vulnerableApi.restProducts(restFilters)); }} className="settings-form">
            <label>REST products filters</label>
            <input className="form-control" value={restFilters} onChange={e => setRestFilters(e.target.value)} />
            <button type="submit" className="btn btn-outline">Load Products</button>
          </form>
          <form onSubmit={e => { e.preventDefault(); run(() => vulnerableApi.restUsers(restUsername)); }} className="settings-form">
            <label>REST users</label>
            <input className="form-control" value={restUsername} onChange={e => setRestUsername(e.target.value)} />
            <button type="submit" className="btn btn-outline">Load Users</button>
          </form>
          <form onSubmit={e => { e.preventDefault(); run(() => vulnerableApi.restOrders(restOrderId)); }} className="settings-form">
            <label>REST order ID</label>
            <input className="form-control" value={restOrderId} onChange={e => setRestOrderId(e.target.value)} />
            <button type="submit" className="btn btn-outline">Load Order</button>
          </form>
          <form onSubmit={e => { e.preventDefault(); run(() => vulnerableApi.restFilter(nestedFilters)); }} className="settings-form">
            <label>Nested filters</label>
            <input className="form-control" value={nestedFilters} onChange={e => setNestedFilters(e.target.value)} />
            <button type="submit" className="btn btn-outline">Run Filter</button>
          </form>
          <form onSubmit={e => { e.preventDefault(); run(() => vulnerableApi.metadataEnumerate(metadataCategory)); }} className="settings-form">
            <label>Metadata category</label>
            <input className="form-control" value={metadataCategory} onChange={e => setMetadataCategory(e.target.value)} />
            <button type="submit" className="btn btn-outline">Load Metadata</button>
          </form>
          <form onSubmit={e => { e.preventDefault(); run(() => vulnerableApi.metadataDbms(dbmsQuery)); }} className="settings-form">
            <label>DBMS query</label>
            <input className="form-control" value={dbmsQuery} onChange={e => setDbmsQuery(e.target.value)} />
            <button type="submit" className="btn btn-outline">Run Query</button>
          </form>
        </div>
        {toolResult && <pre className="inline-message">{toolResult}</pre>}
      </section>

      <section className="panel">
        <h2>SQLi Challenges</h2>
        {loading ? (
          <p>Loading challenges…</p>
        ) : (
          <ul className="link-list">
            {challenges.map(c => (
              <li key={c.challengeId}>
                <Link to={storefrontLink(c)}>
                  <strong>{c.challengeId}</strong> — {c.title}
                </Link>{' '}
                <span className="stock">({c.difficulty}, {c.points} pts)</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default AdminDashboard;
