import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { useApi } from '../hooks/useApi';
import { useCategories } from '../hooks/useCategories';
import { vulnerableApi } from '../utils/vulnerableApi';

function ProductsPage() {
  const { data, error, loading } = useApi('/api/products/list?limit=100');
  const { categories, nameById } = useCategories();
  const [brand, setBrand] = useState('');
  const [filtered, setFiltered] = useState(null);

  useEffect(() => {
    if (!brand.trim()) {
      setFiltered(null);
      return;
    }
    vulnerableApi.productFilter({ brand: brand.trim() })
      .then(result => setFiltered(result.products || []))
      .catch(() => setFiltered(null));
  }, [brand]);

  const products = filtered || data?.products || [];

  const sorted = useMemo(() => {
    return [...products];
  }, [products]);

  return (
    <div className="products-page">
      <div className="page-header">
        <div>
          <h1>All Products</h1>
          <p className="page-subtitle">
            {loading ? 'Loading catalog…' : `${products.length} products available`}
          </p>
        </div>
        <label className="sort-control">
          <span>Brand filter</span>
          <input className="form-control" value={brand}
            onChange={event => setBrand(event.target.value)}
            placeholder="Filter by brand" />
        </label>

      </div>

      <div className="category-tabs">
        <Link to="/products" className="category-tab active">All</Link>
        {categories.map(category => (
          <Link
            key={category.id}
            to={`/categories/${category.id}`}
            className="category-tab"
          >
            {category.name}
          </Link>
        ))}
      </div>

      {loading && <div className="loading">Loading products…</div>}
      {error && <div className="error">Could not load products: {error.message}</div>}

      {!loading && !error && sorted.length === 0 && (
        <div className="empty-state">
          <h3>No products found</h3>
          <p>The catalog is empty right now.</p>
        </div>
      )}

      {!loading && !error && sorted.length > 0 && (
        <div className="product-grid">
          {sorted.map(product => (
            <ProductCard
              key={product.id}
              product={product}
              categoryName={nameById[String(product.category_id)]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default ProductsPage;
