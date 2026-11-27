// ShopEase lab-only API client.
// Uses realistic vulnerable application URLs.

const CART_SESSION_ID = 'shopease-frontend';

export function cartSessionId() { return CART_SESSION_ID; }

export function currentUserId() {
  try {
    const raw = localStorage.getItem('shopease_user');
    const user = raw ? JSON.parse(raw) : null;
    return user?.id || 1;
  } catch { return 1; }
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    ...options,
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'X-Shopease-Detector': '1',
      'X-Shopease-User-Id': String(currentUserId()),
      ...(options.headers || {})
    }
  });
  const solved = response.headers.get('X-Shopease-Solved');
  if (solved && typeof window !== 'undefined') {
    const ids = solved.split(',').map(id => id.trim()).filter(Boolean);
    window.dispatchEvent(new CustomEvent('shopease:challenge-solved', { detail: ids }));
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (typeof data.error === 'object' && data.error?.message)
      || data.dbError
      || (typeof data.error === 'string' ? data.error : null)
      || `Request failed (${response.status})`;
    const error = new Error(message);
    error.response = data;
    throw error;
  }
  return data;
}

function get(path, options = {}) { return request(path, options); }
function post(path, body) { return request(path, { method: 'POST', body: JSON.stringify(body || {}) }); }
function put(path, body) { return request(path, { method: 'PUT', body: JSON.stringify(body || {}) }); }

export const vulnerableApi = {
  request,
  // Auth - normal app URLs
  login: (email, password) => post('/login', { email, password }),
  loginGet: (email, password) => post('/login', { email, password }),
  rememberMe: email => get(`/api/auth/remember-me?email=${encodeURIComponent(email)}`),
  register: data => post('/registration', data),
  passwordReset: email => post('/api/auth/password-reset', { email }),
  changePassword: data => post('/api/auth/change-password', data),
  validateSession: token => get(`/api/sessions/validate?token=${encodeURIComponent(token || '')}`),
  validateSessionId: sessionId => get(`/api/sessions/validate?session_id=${encodeURIComponent(sessionId || '')}`),

  // Catalog - normal URLs
  productList: params => get(`/products?${new URLSearchParams(params)}`),
  productSearch: q => get(`/search?q=${encodeURIComponent(q)}`),
  productDetails: id => get(`/product/${encodeURIComponent(id)}`),
  productFilter: params => get(`/products/filter?${new URLSearchParams(params)}`),
  autocomplete: q => get(`/api/search/autocomplete?q=${encodeURIComponent(q)}`),
  searchHistory: query => get(`/api/search/history?query=${encodeURIComponent(query)}`),
  searchOob: q => get(`/api/search/oob?q=${encodeURIComponent(q)}`),
  categoryList: () => get('/api/categories/list'),
  categoryProducts: id => get(`/category/${encodeURIComponent(id)}`),
  restProducts: filters => get(`/api/rest/products?filters=${encodeURIComponent(filters || '')}`),
  restUsers: username => get(`/api/rest/users?username=${encodeURIComponent(username || '')}`),
  restOrders: orderId => get(`/api/rest/orders?order_id=${encodeURIComponent(orderId || '')}`),
  restFilter: filters => get(`/api/rest/filter?filters=${encodeURIComponent(filters || '')}`),
  productGroup: field => get(`/api/products/group?field=${encodeURIComponent(field)}`),
  processHeaders: forwardedFor => get('/api/headers/process', { headers: forwardedFor ? { 'X-Forwarded-For': forwardedFor } : {} }),

  // Cart & wishlist - normal URLs
  cartView: () => get(`/cart?sessionId=${encodeURIComponent(cartSessionId())}`),
  cartAdd: (productId, quantity = 1) => post('/cart/add', { sessionId: cartSessionId(), product_id: productId, quantity }),
  cartQuantity: (productId, quantity) => post('/cart/update', { sessionId: cartSessionId(), product_id: productId, quantity }),
  cartRemove: productId => post('/api/cart/remove', { sessionId: cartSessionId(), product_id: productId }),
  wishlistView: userId => get(`/api/wishlist?user_id=${encodeURIComponent(userId || currentUserId())}`),
  wishlistAdd: productId => post('/api/wishlist/add', { user_id: currentUserId(), product_id: productId }),
  wishlistRemove: productId => post('/api/wishlist/remove', { user_id: currentUserId(), product_id: productId }),

  // Checkout / orders
  couponValidate: code => post('/api/coupons/validate', { code }),
  checkout: payload => post('/checkout', payload),
  orderHistory: () => get(`/orders?user_id=${currentUserId()}`),
  orderTrack: orderId => get(`/order/${encodeURIComponent(orderId)}`),
  invoiceLookup: invoiceId => get(`/api/invoices/lookup?invoice_id=${encodeURIComponent(invoiceId)}`),

  // Profile / reviews
  profileView: userId => get(`/profile?user_id=${encodeURIComponent(userId || currentUserId())}`),
  profileSecondOrder: userId => get(`/profile/render?user_id=${encodeURIComponent(userId || currentUserId())}`),
  profileUpdate: data => post('/profile/update', data),
  reviewsView: productId => get(`/api/products/reviews?product_id=${encodeURIComponent(productId)}`),
  reviewsAdd: data => post('/api/products/reviews', data),
  reviewSecondOrder: reviewId => get(`/api/products/reviews/second-order?review_id=${encodeURIComponent(reviewId)}`),
  searchSave: data => post('/api/search/save', data),
  searchSecondOrder: term => get(`/api/search/second-order?term=${encodeURIComponent(term || '')}`),
  addressAdd: data => post('/api/addresses', data),
  addressLookup: label => get(`/api/addresses/lookup?label=${encodeURIComponent(label || '')}`),
  adminSecondOrder: logId => get(`/api/admin/second-order?log_id=${encodeURIComponent(logId)}`),

  // Admin (keep existing)
  adminUsers: search => get(`/api/admin/users?search=${encodeURIComponent(search)}`),
  adminProducts: q => get(`/api/admin/products?q=${encodeURIComponent(q)}`),
  adminReports: dateRange => get(`/api/admin/reports?date_range=${encodeURIComponent(dateRange)}`),
  adminOrders: status => get(`/api/admin/orders?status=${encodeURIComponent(status)}`),
  adminOperations: param => request(`/api/admin/operations?param=${encodeURIComponent(param || 'SELECT 1')}`, { method: 'POST', body: JSON.stringify({}) }),
  metadataEnumerate: category => get(`/api/metadata/enumerate?category=${encodeURIComponent(category)}`),
  metadataDbms: query => get(`/api/metadata/dbms?query=${encodeURIComponent(query)}`),
};

export default vulnerableApi;
