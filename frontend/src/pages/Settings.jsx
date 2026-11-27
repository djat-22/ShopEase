import React, { useState, useEffect } from 'react';
import { vulnerableApi } from '../utils/vulnerableApi';

function getStoredUser() {
  try {
    const raw = localStorage.getItem('shopease_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function Settings() {
  const user = getStoredUser();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forwardedFor, setForwardedFor] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!user?.id) return;
    vulnerableApi.profileView(user.id)
      .then(data => {
        if (data.profile) {
          setFirstName(data.profile.first_name || '');
          setLastName(data.profile.last_name || '');
          setPhone(data.profile.phone || '');
          setEmail(data.profile.email || '');
        }
      })
      .catch(() => {});
  }, [user?.id]);

  const updateProfile = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    try {
      const data = await vulnerableApi.profileUpdate({
        user_id: user.id, first_name: firstName, last_name: lastName, phone
      });
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (!user?.id) return;
    try {
      const data = await vulnerableApi.changePassword({
        email, current_password: currentPassword, new_password: newPassword
      });
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  const processHeaders = async (e) => {
    e.preventDefault();
    try {
      const data = await vulnerableApi.processHeaders(forwardedFor);
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Settings</h1>
        <p className="page-subtitle">Edit profile and change password.</p>
      </div>

      {!user ? (
        <div className="empty-state">
          <h3>You are not signed in</h3>
          <p>Log in to edit your settings.</p>
          <a href="/login" className="btn btn-primary">Login</a>
        </div>
      ) : (
      <>
      <div className="panel">
        <h2>Profile</h2>
        <form onSubmit={updateProfile}>
          <div className="form-group">
            <label>First name</label>
            <input type="text" className="form-control" value={firstName} onChange={e => setFirstName(e.target.value)} placeholder="First name" />
          </div>
          <div className="form-group">
            <label>Last name</label>
            <input type="text" className="form-control" value={lastName} onChange={e => setLastName(e.target.value)} placeholder="Last name" />
          </div>
          <div className="form-group">
            <label>Phone</label>
            <input type="text" className="form-control" value={phone} onChange={e => setPhone(e.target.value)} placeholder="Phone" />
          </div>
          <button type="submit" className="btn btn-primary">Update Profile</button>
        </form>
      </div>

      <div className="panel">
        <h2>Change Password</h2>
        <form onSubmit={changePassword}>
          <div className="form-group">
            <label>Current password</label>
            <input type="password" className="form-control" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Current password" />
          </div>
          <div className="form-group">
            <label>New password</label>
            <input type="password" className="form-control" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password" />
          </div>
          <button type="submit" className="btn btn-primary">Change Password</button>
        </form>
      </div>

      <div className="panel">
        <h2>Client diagnostics</h2>
        <p className="page-subtitle">Check how the store records request headers for support diagnostics.</p>
        <form onSubmit={processHeaders}>
          <div className="form-group">
            <label>Forwarded IP</label>
            <input type="text" className="form-control" value={forwardedFor}
              onChange={e => setForwardedFor(e.target.value)} placeholder="X-Forwarded-For value" />
          </div>
          <button type="submit" className="btn btn-outline">Send Diagnostic</button>
        </form>
      </div>

      {result && <pre className="panel">{result}</pre>}
      </>
      )}
    </div>
  );
}

export default Settings;
