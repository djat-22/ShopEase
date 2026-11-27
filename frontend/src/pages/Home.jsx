import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import ProductCard from '../components/ProductCard';
import { useCategories } from '../hooks/useCategories';

function HomePage() {
  const { categories, nameById } = useCategories();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    axios
      .get('/api/products/list?limit=8', { withCredentials: true })
      .then(response => {
        if (!cancelled) setProducts(response.data.products || []);
      })
      .catch(() => {
        if (!cancelled) setProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-content">
          <span className="hero-badge">Arctic Cyan Collection</span>
          <h1>Everything you need, delivered with ease.</h1>
          <p>
            Browse electronics, fashion, home essentials, sports gear and
            computers — all in one clean shopping experience.
          </p>
          <div className="hero-actions">
            <Link to="/products" className="btn btn-primary">Shop Products</Link>
            <Link to="/categories/1" className="btn btn-outline">Browse Categories</Link>
            <Link to="/challenges" className="btn btn-outline">SQLi Challenges</Link>
          </div>
          <div className="hero-stats">
            <div><strong>50+</strong><span>Products</span></div>
            <div><strong>5</strong><span>Categories</span></div>
            <div><strong>24/7</strong><span>Support</span></div>
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="hero-art-card">
            <span>New arrivals</span>
            <strong>Fresh picks every week</strong>
          </div>
          <div className="hero-art-card alt">
            <span>Free shipping</span>
            <strong>On orders over $50</strong>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>Shop by category</h2>
          <Link to="/products" className="text-link">View all products</Link>
        </div>
        <div className="category-strip">
          {categories.map(category => (
            <Link
              key={category.id}
              to={`/categories/${category.id}`}
              className="category-pill"
            >
              <strong>{category.name}</strong>
              <span>{category.description}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section">
        <div className="section-heading">
          <h2>Featured products</h2>
          <Link to="/products" className="text-link">See everything</Link>
        </div>

        {loading && <div className="loading">Loading products…</div>}

        {!loading && (
          <div className="product-grid">
            {products.map(product => (
              <ProductCard
                key={product.id}
                product={product}
                categoryName={nameById[String(product.category_id)]}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default HomePage;
