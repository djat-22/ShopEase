import React, { useState } from 'react';
import { vulnerableApi } from '../utils/vulnerableApi';

function ChangePassword() {
  const [username, setUsername] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await vulnerableApi.changePassword({
        email: username,
        current_password: currentPassword,
        new_password: newPassword
      });
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResult(JSON.stringify(err.response || { error: err.message }, null, 2));
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Change Password</h1>
        <p className="page-subtitle">Change your password using current password.</p>
      </div>
      <form onSubmit={handleSubmit} className="panel">
        <div className="form-group">
          <label>Email</label>
          <input type="text" className="form-control" value={username} onChange={e => setUsername(e.target.value)} placeholder="Email or username" required />
        </div>
        <div className="form-group">
          <label>Current password</label>
          <input type="password" className="form-control" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} placeholder="Current password" required />
        </div>
        <div className="form-group">
          <label>New password</label>
          <input type="password" className="form-control" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="New password" required />
        </div>
        <button type="submit" className="btn btn-primary">Change</button>
      </form>
      {result && <pre className="panel">{result}</pre>}
    </div>
  );
}

export default ChangePassword;
