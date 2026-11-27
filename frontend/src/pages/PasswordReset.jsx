import React, { useState } from 'react';
import { vulnerableApi } from '../utils/vulnerableApi';

function PasswordReset() {
  const [username, setUsername] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const data = await vulnerableApi.passwordReset(username);
      setResult(JSON.stringify(data, null, 2));
    } catch (err) {
      setResult(String(err));
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Password Reset</h1>
        <p className="page-subtitle">Request a password reset link.</p>
      </div>
      <form onSubmit={handleSubmit} className="panel">
        <input
          type="text"
          value={username}
          onChange={e => setUsername(e.target.value)}
          placeholder="Username"
          required
        />
        <button type="submit" className="btn btn-primary">Reset</button>
      </form>
      {result && <pre className="panel">{result}</pre>}
    </div>
  );
}

export default PasswordReset;