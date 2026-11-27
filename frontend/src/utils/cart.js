const CART_KEY = 'shopease_cart';

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function write(key, items) {
  localStorage.setItem(key, JSON.stringify(items));
  window.dispatchEvent(new Event('cart-updated'));
}

export function getCart() {
  return read(CART_KEY);
}

export function addToCart(product, quantity = 1) {
  const items = getCart();
  const id = Number(product.id);
  const existing = items.find(item => item.id === id);

  if (existing) {
    existing.quantity += quantity;
  } else {
    items.push({
      id,
      name: product.name,
      price: Number(product.price) || 0,
      image: `/images/products/${id}.jpg`,
      quantity
    });
  }

  write(CART_KEY, items);
  return items;
}

export function removeFromCart(id) {
  write(CART_KEY, getCart().filter(item => item.id !== Number(id)));
}

export function updateQuantity(id, quantity) {
  const next = Math.max(1, Number(quantity) || 1);
  write(
    CART_KEY,
    getCart().map(item =>
      item.id === Number(id) ? { ...item, quantity: next } : item
    )
  );
}

export function clearCart() {
  write(CART_KEY, []);
}

export function cartCount() {
  return getCart().reduce((total, item) => total + item.quantity, 0);
}

export function cartTotal() {
  return getCart().reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );
}

export function formatPrice(value) {
  return `$${(Number(value) || 0).toFixed(2)}`;
}
