import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { vulnerableApi } from '../utils/vulnerableApi';

function RegisterPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone: ''
  });
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);

  const handleRegister = async event => {
    event.preventDefault();
    setMessage('');
    try {
      const data = await vulnerableApi.register(formData);
      if (data.success || !data.error) {
        setSuccess(true);
        setMessage('Registration successful! You can now log in.');
      } else {
        setSuccess(false);
        setMessage(data.error || 'Registration failed');
      }
    } catch {
      setSuccess(false);
      setMessage('Registration error — please try again.');
    }
  };

  const handleChange = field => event => {
    setFormData({ ...formData, [field]: event.target.value });
  };

  return (
    <div className="auth-page">
      <div className="auth-form">
        <h1>Create your account</h1>
        <p className="page-subtitle">Join ShopEase in under a minute.</p>
        <form onSubmit={handleRegister}>
          <div className="form-row">
            <div className="form-group">
              <label>First name</label>
              <input type="text" className="form-control" value={formData.first_name}
                onChange={handleChange('first_name')} required />
            </div>
            <div className="form-group">
              <label>Last name</label>
              <input type="text" className="form-control" value={formData.last_name}
                onChange={handleChange('last_name')} required />
            </div>
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="text" className="form-control" value={formData.email}
              onChange={handleChange('email')} required />
          </div>
          <div className="form-group">
            <label>Phone</label>
            <input type="text" className="form-control" value={formData.phone}
              onChange={handleChange('phone')} />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input type="password" className="form-control" value={formData.password}
              onChange={handleChange('password')} required />
          </div>
          {message && (
            <div className={`auth-message ${success ? 'success' : 'error'}`}>
              {message}
            </div>
          )}
          <button type="submit" className="btn btn-primary btn-block">Register</button>
        </form>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}

export default RegisterPage;
