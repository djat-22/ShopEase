import { useEffect, useState } from 'react';
import axios from 'axios';

const map = (endpoint) => {
  if (endpoint.startsWith('/api/products/list')) return endpoint.replace('/api/products/list', '/products');
  if (endpoint.startsWith('/api/products/details')) {
    const id = new URL('http://x'+endpoint).searchParams.get('id');
    return `/product/${encodeURIComponent(id||'')}`;
  }
  if (endpoint.startsWith('/api/products/search')) return endpoint.replace('/api/products/search', '/search');
  if (endpoint.startsWith('/api/categories/products')) {
    const id = new URL('http://x'+endpoint).searchParams.get('category_id');
    return `/category/${encodeURIComponent(id||'')}`;
  }
  return endpoint.startsWith('/api') ? endpoint : `/api${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
};

export function useApi(endpoint, options = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const url = map(endpoint);

  useEffect(() => {
    let cancelled = false;
    axios.get(url, { withCredentials: true, headers: { 'X-Shopease-Detector':'1' } })
      .then(res => { if (!cancelled) setData(res.data); })
      .catch(err => { if (!cancelled) setError(err); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [url]);

  return { data, error, loading };
}

export default { useApi };
