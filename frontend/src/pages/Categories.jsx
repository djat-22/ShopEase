import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { vulnerableApi } from '../utils/vulnerableApi';

function CategoryPage() {
  const { id } = useParams();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    vulnerableApi.categoryList()
      .then(data => setCategories(data.categories || []))
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    setError(null);
    vulnerableApi.categoryProducts(id)
      .then(data => setProducts(data.products || []))
      .catch(err => {
        setError(err.message || 'Could not load category');
        setProducts([]);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const current = categories.find(category => String(category.id) === String(id));

  return (
    <div className="category-page">
      <div className="page-header">
        <div>
          <p className="breadcrumb">
            <Link to="/">Home</Link> / <Link to="/products">Products</Link> /{' '}
            {current ? current.name : 'Category'}
          </p>
          <h1>{current ? current.name : 'Category'}</h1>
          <p className="page-subtitle">
            {current?.description || 'Browse products in this category.'}
          </p>
        </div>
        <Link to="/products" className="btn btn-outline">All Products</Link>
      </div>

      <div className="category-tabs">
        {categories.map(category => (
          <Link
            key={category.id}
            to={`/categories/${category.id}`}
            className={`category-tab ${String(category.id) === String(id) ? 'active' : ''}`}
          >
            {category.name}
          </Link>
        ))}
      </div>

      {loading && <div className="loading">Loading products…</div>}
      {error && <div className="error">{error}</div>}

      {!loading && !error && products.length === 0 && (
        <div className="empty-state">
          <h3>No products in this category</h3>
          <p>Try another category or browse the full catalog.</p>
          <Link to="/products" className="btn btn-primary">View Products</Link>
        </div>
      )}

      {!loading && !error && products.length > 0 && (
        <div className="product-grid">
          {products.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={product.category_name || current?.name}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default CategoryPage;
