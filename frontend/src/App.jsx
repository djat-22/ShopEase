import React, { useEffect, useState } from 'react';
import { Routes, Route, Link, NavLink } from 'react-router-dom';
import HomePage from './pages/Home';
import ProductsPage from './pages/Products';
import SearchPage from './pages/Search';
import CategoryPage from './pages/Categories';
import ProductDetailPage from './pages/ProductDetails';
import CartPage from './pages/Cart';
import CheckoutPage from './pages/Checkout';
import OrdersPage from './pages/Orders';
import WishlistPage from './pages/Wishlist';
import ReviewsPage from './pages/Reviews';
import LoginPage from './pages/Login';
import RegisterPage from './pages/Register';
import PasswordResetPage from './pages/PasswordReset';
import ChangePasswordPage from './pages/ChangePassword';
import SettingsPage from './pages/Settings';
import ProfilePage from './pages/Profile';
import AdminPage from './pages/Admin';
import AdminDashboard from './pages/AdminDashboard';
import AdminPanel from './pages/AdminPanel';
import ChallengesPage from './pages/Challenges';
import SqliLabDashboard from './pages/SqliLabDashboard';
// AppSqliDashboard removed; replaced by AdminPanel
import { cartCount } from './utils/cart';

// Arctic Cyan theme CSS
import './App.css';

function App() {
  const [count, setCount] = useState(cartCount());
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('shopease_user')); } catch { return null; }
  });

  useEffect(() => {
    const refresh = () => setCount(cartCount());
    const syncUser = () => {
      try { setUser(JSON.parse(localStorage.getItem('shopease_user'))); } catch { setUser(null); }
    };
    window.addEventListener('cart-updated', refresh);
    window.addEventListener('storage', syncUser);
    window.addEventListener('auth-updated', syncUser);
    return () => {
      window.removeEventListener('cart-updated', refresh);
      window.removeEventListener('storage', syncUser);
      window.removeEventListener('auth-updated', syncUser);
    };
  }, []);

  const navClass = ({ isActive }) => (isActive ? 'active' : undefined);

  return (
    <div className="app">
      <header className="main-header">
        <Link to="/" className="logo">
          ShopEase
        </Link>

        <nav className="main-nav">
          <NavLink to="/" end className={navClass}>Home</NavLink>
          <NavLink to="/products" className={navClass}>Products</NavLink>
          <NavLink to="/categories/1" className={navClass}>Categories</NavLink>
          <NavLink to="/search" className={navClass}>Search</NavLink>
          <NavLink to="/wishlist" className={navClass}>Wishlist</NavLink>
          <NavLink to="/orders" className={navClass}>Orders</NavLink>
          <NavLink to="/challenges" className={navClass}>Challenges</NavLink>
          {user?.role === 'admin' && (
            <NavLink to="/admin/panel" className={navClass}>Admin Panel</NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <NavLink to="/profile" className="nav-auth">Profile</NavLink>
              <NavLink to="/settings" className="nav-auth">Settings</NavLink>
            </>
          ) : (
            <>
              <NavLink to="/login" className="nav-auth">Login</NavLink>
              <NavLink to="/register" className="nav-auth">Register</NavLink>
            </>
          )}
          <Link to="/cart" className="cart-link">
            Cart <span className="cart-badge">{count}</span>
          </Link>
        </div>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/categories/:id" element={<CategoryPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/password-reset" element={<PasswordResetPage />} />
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="/sqli-lab" element={<AdminPanel />} />
          <Route path="/admin/panel" element={<AdminPanel />} />
          <Route path="/sqli-lab-legacy" element={<SqliLabDashboard />} />
        </Routes>
      </main>

      <footer className="main-footer">
        <p>ShopEase SQLi Lab &copy; 2026</p>
        <p className="footer-note">Training environment — deliberately vulnerable</p>
      </footer>
    </div>
  );
}

export default App;
