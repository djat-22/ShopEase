import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { vulnerableApi } from '../utils/vulnerableApi';

function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const applyLogin = data => {
    if (data.success || data.user || data.token) {
      vulnerableApi.rememberMe(email).catch(() => {});
      setSuccess(true);
      setMessage('Login successful! Redirecting…');
      localStorage.setItem('shopease_user', JSON.stringify(data.user));
      localStorage.setItem('shopease_token', data.token || '');
      window.dispatchEvent(new Event('auth-updated'));
      const target = data.user?.role === 'admin' ? '/admin' : '/profile';
      window.setTimeout(() => navigate(target), 800);
      return true;
    }
    setSuccess(false);
    setMessage(data.error || 'Login failed');
    return false;
  };

  const handleLogin = async event => {
    event.preventDefault();
    setMessage('');
    try {
      if (applyLogin(await vulnerableApi.login(email, password))) return;
    } catch {
      // Fall back to the GET variant exposed by the same vulnerable endpoint.
    }
    try {
      applyLogin(await vulnerableApi.loginGet(email, password));
    } catch {
      setSuccess(false);
      setMessage('Login error — please try again.');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-form">
        <h1>Welcome back</h1>
        <p className="page-subtitle">Sign in to continue shopping.</p>
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label>Email</label>
            <input type="text" className="form-control" value={email}
              onChange={event => setEmail(event.target.value)} required />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" className="form-control" value={password}
              onChange={event => setPassword(event.target.value)} required />
          </div>
          {message && (
            <div className={`auth-message ${success ? 'success' : 'error'}`}>
              {message}
            </div>
          )}
          <button type="submit" className="btn btn-primary btn-block">Login</button>
        </form>
        <p className="auth-switch">
          New to ShopEase? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}

export default LoginPage;
