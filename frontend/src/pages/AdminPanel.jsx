import React, { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

// The full user list and per-user details live only on the "Manage Users"
// page (/admin). This route is kept as a shortcut that redirects there.
export default function AdminPanel() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    try { setUser(JSON.parse(localStorage.getItem('shopease_user'))); } catch { setUser(null); }
  }, []);

  if (!user || user.role !== 'admin') {
    return (
      <div className="page">
        <div className="page-header"><h1>Admin Panel</h1></div>
        <div className="alert error">Access denied. Admin users only.</div>
        <Link to="/login" className="btn btn-primary">Login as admin</Link>
      </div>
    );
  }

  return <Navigate to="/admin" replace />;
}
