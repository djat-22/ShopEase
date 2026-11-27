const WISHLIST_KEY = 'shopease_wishlist';

function read() {
  try {
    const value = JSON.parse(localStorage.getItem(WISHLIST_KEY));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(items) {
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event('wishlist-updated'));
}

export function getWishlist() {
  return read();
}

export function isInWishlist(id) {
  return read().some(item => item.id === Number(id));
}

export function toggleWishlist(product) {
  const id = Number(product.id);
  const items = read();
  const exists = items.some(item => item.id === id);

  const next = exists
    ? items.filter(item => item.id !== id)
    : [
        ...items,
        {
          id,
          name: product.name,
          price: Number(product.price) || 0,
          image: `/images/products/${id}.jpg`
        }
      ];

  write(next);
  return !exists;
}

export function removeFromWishlist(id) {
  write(read().filter(item => item.id !== Number(id)));
}

export function wishlistCount() {
  return read().length;
}
