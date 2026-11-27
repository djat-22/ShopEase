import { useEffect, useState } from 'react';
import axios from 'axios';

export function useCategories() {
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    let cancelled = false;
    axios
      .get('/api/categories/list', { withCredentials: true })
      .then(response => {
        if (!cancelled) setCategories(response.data.categories || []);
      })
      .catch(() => {
        if (!cancelled) setCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const nameById = categories.reduce((map, category) => {
    map[String(category.id)] = category.name;
    return map;
  }, {});

  return { categories, nameById };
}

export default useCategories;
