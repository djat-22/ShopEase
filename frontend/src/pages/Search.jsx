import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { useCategories } from '../hooks/useCategories';
import { vulnerableApi } from '../utils/vulnerableApi';

function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const { nameById } = useCategories();

  const runSearch = async term => {
    if (!term.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const data = await vulnerableApi.productSearch(term);
      setResults(data.products || []);
      vulnerableApi.autocomplete(term)
        .then(result => setSuggestions(result.suggestions || []))
        .catch(() => setSuggestions([]));
      setSearched(true);
    } catch (err) {
      setError(`Search failed on /search (param: q): ${err.message || 'Unknown error'}`);
      setResults([]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) runSearch(initialQuery);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = event => {
    event.preventDefault();
    const term = query;
    if (!term.trim()) return;
    setSearchParams({ q: term });
    runSearch(term);
  };

  return (
    <div className="search-page">
      <div className="page-header">
        <div>
          <h1>Product Search</h1>
          <p className="page-subtitle">Find exactly what you are looking for.</p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="search-form">
        <input
          type="text"
          className="search-input"
          value={query}
          onChange={event => setQuery(event.target.value)}
          placeholder="Search products, brands, descriptions…"
          aria-label="Search products"
        />
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {suggestions.length > 0 && (
        <div className="category-strip">
          {suggestions.map(suggestion => (
            <button type="button" key={suggestion.id} className="category-pill"
              onClick={() => {
                setQuery(suggestion.name);
                setSearchParams({ q: suggestion.name });
                runSearch(suggestion.name);
              }}>
              <strong>{suggestion.name}</strong>
            </button>
          ))}
        </div>
      )}

      {loading && <div className="loading">Searching…</div>}
      {error && <div className="error">Search failed: {error}</div>}

      {searched && !loading && !error && (
        <div className="results-section">
          <div className="section-heading">
            <h2>
              {results.length} result{results.length === 1 ? '' : 's'} for “{searchParams.get('q') || query}”
            </h2>
            <Link to="/products" className="text-link">Browse all products</Link>
          </div>

          {results.length === 0 ? (
            <div className="empty-state">
              <h3>No matches</h3>
              <p>Try a different keyword or browse the full catalog.</p>
              <Link to="/products" className="btn btn-primary">View Products</Link>
            </div>
          ) : (
            <div className="product-grid">
              {results.map(product => (
                <ProductCard
                  key={product.id}
                  product={product}
                  categoryName={nameById[String(product.category_id)]}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchPage;
