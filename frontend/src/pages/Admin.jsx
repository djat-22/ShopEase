import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { vulnerableApi } from '../utils/vulnerableApi';

function getStoredUser() {
  try {
    const raw = localStorage.getItem('shopease_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function AdminPage() {
  const [currentUser] = useState(getStoredUser());
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [catalog, setCatalog] = useState([]);
  const [orders, setOrders] = useState([]);
  const [report, setReport] = useState(null);
  const [opResult, setOpResult] = useState('');
  const [userSearch, setUserSearch] = useState('%');
  const [productQuery, setProductQuery] = useState('products');
  const [orderStatus, setOrderStatus] = useState('pending');
  const [dateRange, setDateRange] = useState('2020-01-01..2030-01-01');
  const [operationParam, setOperationParam] = useState('SELECT COUNT(*) FROM products');
  const [auditLogId, setAuditLogId] = useState('');
  const [auditResult, setAuditResult] = useState('');

  // Add / delete user form state
  const [newUser, setNewUser] = useState({ email: '', password: '', first_name: '', last_name: '' });
  const [deleteUserId, setDeleteUserId] = useState('');
  const [userActionMsg, setUserActionMsg] = useState('');
  const [newProduct, setNewProduct] = useState({ name: '', price: '', category_id: '1', brand: '' });
  const [productActionMsg, setProductActionMsg] = useState('');
  const [activeTab, setActiveTab] = useState('users');

  const loadAdminData = async (search = userSearch) => {
    setLoading(true);
    setError(null);
    try {
      const [userData, productData, orderData, reportData] = await Promise.all([
        vulnerableApi.adminUsers(search),
        vulnerableApi.adminProducts(productQuery),
        vulnerableApi.adminOrders(orderStatus),
        vulnerableApi.adminReports(dateRange)
      ]);
      setUsers((userData.users || []).filter(u => /^\d+$/.test(String(u.id))));
      setCatalog(productData.metadata || []);
      setOrders(orderData.orders || []);
      setReport(reportData.report || null);
    } catch (err) {
      setError(err.message || 'Could not reach the admin API');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin') {
      setLoading(false);
      return;
    }
    loadAdminData('%');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const runSearch = async event => {
    event.preventDefault();
    loadAdminData(userSearch);
  };

  const refreshReports = async event => {
    event.preventDefault();
    try {
      const [productData, orderData, reportData] = await Promise.all([
        vulnerableApi.adminProducts(productQuery),
        vulnerableApi.adminOrders(orderStatus),
        vulnerableApi.adminReports(dateRange)
      ]);
      setCatalog(productData.metadata || []);
      setOrders(orderData.orders || []);
      setReport(reportData.report || null);
    } catch (err) {
      setError(err.message || 'Could not refresh admin data');
    }
  };

  const runOperation = async event => {
    event?.preventDefault();
    try {
      const data = await vulnerableApi.adminOperations(operationParam);
      setOpResult(JSON.stringify(data.results || data, null, 2));
    } catch (err) {
      setOpResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  const replayAudit = async event => {
    event.preventDefault();
    if (!auditLogId.trim()) return;
    try {
      const data = await vulnerableApi.adminSecondOrder(auditLogId.trim());
      setAuditResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setAuditResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  const addUser = async event => {
    event.preventDefault();
    setUserActionMsg('');
    try {
      const data = await vulnerableApi.register(newUser);
      setUserActionMsg(`User added: ${data.message || 'success'}`);
      loadAdminData(userSearch);
    } catch (err) {
      setUserActionMsg(err.message || 'Failed to add user');
    }
  };

  const deleteUser = async event => {
    event.preventDefault();
    if (!deleteUserId.trim()) return;
    setUserActionMsg('');
    try {
      const data = await vulnerableApi.adminOperations(`DELETE FROM users WHERE id=${deleteUserId.trim()}`);
      setUserActionMsg(`Delete executed: ${JSON.stringify(data.results || data)}`);
      loadAdminData(userSearch);
    } catch (err) {
      setUserActionMsg(err.message || 'Failed to delete user');
    }
  };

  const addProduct = async event => {
    event.preventDefault();
    setProductActionMsg('');
    try {
      const data = await vulnerableApi.adminOperations(
        `INSERT INTO products (name, price, category_id, brand, is_active) VALUES ('${newProduct.name}', ${Number(newProduct.price) || 0}, ${Number(newProduct.category_id) || 1}, '${newProduct.brand}', TRUE)`
      );
      setProductActionMsg(`Product added: ${JSON.stringify(data.results || data)}`);
    } catch (err) {
      setProductActionMsg(err.message || 'Failed to add product');
    }
  };

  const openUser = async user => {
    setSelected(user);
    setDetail(null);
    setDetailLoading(true);
    try {
      const data = await vulnerableApi.profileView(user.id);
      setDetail(data.profile || data);
    } catch {
      setDetail({ error: 'Could not load user details' });
    } finally {
      setDetailLoading(false);
    }
  };

  const saveSettings = event => {
    event.preventDefault();
    localStorage.setItem('shopease_admin_settings', JSON.stringify(settings));
    setSettingsSaved(true);
    window.setTimeout(() => setSettingsSaved(false), 2000);
  };

  // Access gate: only admins may view this page.
  if (!currentUser) {
    return (
      <div className="admin-page">
        <div className="page-header">
          <div>
            <h1>Admin Panel</h1>
            <p className="page-subtitle">Sign in to continue.</p>
          </div>
        </div>
        <div className="empty-state">
          <h3>Authentication required</h3>
          <p>You must be signed in to access the admin panel.</p>
          <Link to="/login" className="btn btn-primary">Login</Link>
        </div>
      </div>
    );
  }

  if (currentUser.role !== 'admin') {
    return (
      <div className="admin-page">
        <div className="page-header">
          <div>
            <h1>Admin Panel</h1>
            <p className="page-subtitle">Restricted area.</p>
          </div>
        </div>
        <div className="empty-state">
          <h3>Access denied</h3>
          <p>Your account ({currentUser.email}) does not have admin privileges.</p>
          <Link to="/" className="btn btn-primary">Go Home</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1>Admin Panel</h1>
          <p className="page-subtitle">
            Signed in as {currentUser.email} · manage users, products, and settings.
          </p>
        </div>
        <Link to="/admin/panel" className="btn btn-outline">Admin Panel</Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Users</span>
          <strong>{loading ? '…' : users.length}</strong>
        </div>
        <div className="stat-card">
          <span>Status</span>
          <strong>{error ? 'Degraded' : 'Online'}</strong>
        </div>
        <div className="stat-card">
          <span>Environment</span>
          <strong>Lab</strong>
        </div>
        <div className="stat-card">
          <span>Users</span>
          <strong>{loading ? '…' : users.length}</strong>
        </div>
      </div>

      <div className="admin-sidebar" style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('users')}>Users</button>
        <button className={`btn ${activeTab === 'addUser' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('addUser')}>Add User</button>
        <button className={`btn ${activeTab === 'addProduct' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('addProduct')}>Add Product</button>
      </div>

      {activeTab === 'users' && (
      <div className="admin-layout">
        <section className="panel">
          <div className="section-heading">
            <h2>Users</h2>
            <span className="badge">{users.length} total</span>
          </div>
          <form onSubmit={runSearch} className="search-form">
            <input className="form-control" value={userSearch}
              onChange={event => setUserSearch(event.target.value)}
              placeholder="Search users" />
            <button type="submit" className="btn btn-outline">Search</button>
          </form>
          <p className="page-subtitle">Click a row to view that user's details.</p>

          {loading && <div className="loading">Loading users…</div>}
          {error && <div className="error">{error}</div>}

          {!loading && !error && (
            <div className="table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(user => (
                    <tr
                      key={user.id}
                      className={selected && String(selected.id) === String(user.id) ? 'selected' : ''}
                      onClick={() => openUser(user)}
                      style={{ cursor: 'pointer' }}
                    >
                      <td>{user.id}</td>
                      <td>{[user.first_name, user.last_name].filter(Boolean).join(' ') || '—'}</td>
                      <td>{user.email}</td>
                      <td><span className="badge">{user.role || 'customer'}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel">
          <h2>User details</h2>
          {!selected && (
            <div className="empty-state soft">
              <h3>No user selected</h3>
              <p>Click a user in the table to view their details.</p>
            </div>
          )}
          {selected && detailLoading && <div className="loading">Loading details…</div>}
          {selected && !detailLoading && detail && (
            detail.error ? (
              <div className="error">{detail.error}</div>
            ) : (
              <div className="detail-list">
                {Object.entries(detail).map(([key, value]) => (
                  <div className="detail-row" key={key}>
                    <span>{key}</span>
                    <strong>{value === null || value === undefined || value === '' ? '—' : String(value)}</strong>
                  </div>
                ))}
              </div>
            )
          )}
        </section>
      </div>
      )}

      {activeTab === 'addProduct' && (
      <section className="panel">
        <div className="section-heading">
          <h2>Add Product</h2>
        </div>
        <form className="settings-form" onSubmit={addProduct}>
          <div className="form-row">
            <div className="form-group">
              <label>Product name</label>
              <input className="form-control" value={newProduct.name}
                onChange={e => setNewProduct({ ...newProduct, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Price</label>
              <input type="number" className="form-control" value={newProduct.price}
                onChange={e => setNewProduct({ ...newProduct, price: e.target.value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Category ID</label>
              <input type="number" className="form-control" value={newProduct.category_id}
                onChange={e => setNewProduct({ ...newProduct, category_id: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Brand</label>
              <input className="form-control" value={newProduct.brand}
                onChange={e => setNewProduct({ ...newProduct, brand: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Add Product</button>
        </form>
        {productActionMsg && <div className="badge badge-success">{productActionMsg}</div>}
      </section>
      )}

      {activeTab === 'addUser' && (
      <section className="panel">
        <div className="section-heading">
          <h2>Add / Delete User</h2>
          {userActionMsg && <span className="badge badge-success">{userActionMsg}</span>}
        </div>
        <form className="settings-form" onSubmit={addUser}>
          <div className="form-row">
            <div className="form-group">
              <label>Email</label>
              <input className="form-control" value={newUser.email}
                onChange={e => setNewUser({ ...newUser, email: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Password</label>
              <input type="password" className="form-control" value={newUser.password}
                onChange={e => setNewUser({ ...newUser, password: e.target.value })} />
            </div>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>First name</label>
              <input className="form-control" value={newUser.first_name}
                onChange={e => setNewUser({ ...newUser, first_name: e.target.value })} />
            </div>
            <div className="form-group">
              <label>Last name</label>
              <input className="form-control" value={newUser.last_name}
                onChange={e => setNewUser({ ...newUser, last_name: e.target.value })} />
            </div>
          </div>
          <button type="submit" className="btn btn-primary">Add User</button>
        </form>

        <form className="settings-form" onSubmit={deleteUser}>
          <div className="form-group">
            <label>Delete user by ID</label>
            <input className="form-control" value={deleteUserId}
              onChange={e => setDeleteUserId(e.target.value)} placeholder="User ID" />
          </div>
          <button type="submit" className="btn btn-outline">Delete User</button>
        </form>
      </section>
      )}
    </div>
  );
}

export default AdminPage;
