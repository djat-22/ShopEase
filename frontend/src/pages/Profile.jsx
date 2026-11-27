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

function ProfilePage() {
  const [user, setUser] = useState(getStoredUser());
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [address, setAddress] = useState({ address_line1: '', city: '', state: '', postal_code: '', country: '' });
  const [addressResult, setAddressResult] = useState('');

  useEffect(() => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    vulnerableApi.profileView(user.id)
      .then(data => {
        if (cancelled) return;
        setProfile(data.profile || data);
      })
      .catch(err => {
        if (!cancelled) setError(err.message || 'Could not load profile');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const handleLogout = () => {
    localStorage.removeItem('shopease_user');
    localStorage.removeItem('shopease_token');
    setUser(null);
    setProfile(null);
    window.dispatchEvent(new Event('auth-updated'));
  };

  const saveAddress = async event => {
    event.preventDefault();
    try {
      const data = await vulnerableApi.addressAdd({ user_id: user.id, ...address });
      setAddressResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setAddressResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  if (!user) {
    return (
      <div className="profile-page">
        <div className="page-header">
          <div>
            <h1>Your Profile</h1>
            <p className="page-subtitle">Manage your account details.</p>
          </div>
        </div>
        <div className="empty-state">
          <h3>You are not signed in</h3>
          <p>Log in to view and edit your profile.</p>
          <div className="hero-actions">
            <Link to="/login" className="btn btn-primary">Login</Link>
            <Link to="/register" className="btn btn-outline">Create Account</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="page-header">
        <div>
          <h1>Your Profile</h1>
          <p className="page-subtitle">Manage your account details.</p>
        </div>
        <button type="button" className="btn btn-ghost" onClick={handleLogout}>
          Log out
        </button>
      </div>

      {loading && <div className="loading">Loading profile…</div>}
      {error && <div className="error">{error}</div>}

      {!loading && !error && profile && (
        <div className="profile-grid">
          <section className="panel">
            <h3>Account details</h3>
            <dl className="profile-list">
              <dt>Email</dt>
              <dd>{profile.email}</dd>
              <dt>Role</dt>
              <dd>{profile.role || 'customer'}</dd>
              <dt>Member since</dt>
              <dd>{profile.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}</dd>
            </dl>
          </section>
        </div>
      )}

      <section className="panel">
        <h2>Saved addresses</h2>
        <form onSubmit={saveAddress} className="settings-form">
          <div className="form-group"><label>Address line</label>
            <input className="form-control" value={address.address_line1} onChange={e => setAddress({ ...address, address_line1: e.target.value })} /></div>
          <div className="form-row">
            <div className="form-group"><label>City</label><input className="form-control" value={address.city} onChange={e => setAddress({ ...address, city: e.target.value })} /></div>
            <div className="form-group"><label>State</label><input className="form-control" value={address.state} onChange={e => setAddress({ ...address, state: e.target.value })} /></div>
          </div>
          <div className="form-row">
            <div className="form-group"><label>Postal code</label><input className="form-control" value={address.postal_code} onChange={e => setAddress({ ...address, postal_code: e.target.value })} /></div>
            <div className="form-group"><label>Country</label><input className="form-control" value={address.country} onChange={e => setAddress({ ...address, country: e.target.value })} /></div>
          </div>
          <button type="submit" className="btn btn-primary">Save Address</button>
        </form>
        {addressResult && <pre className="inline-message">{addressResult}</pre>}
      </section>
    </div>
  );
}

export default ProfilePage;
