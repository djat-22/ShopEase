# Secure Endpoint Status

All secure implementations have been removed from the ShopEase application.

- No `-secure` routes are registered in `backend/server.js`.
- No secure handler functions remain in `backend/routes/`.
- The `safeQuery` helper has been removed from `backend/database/connection.js`.
- All application queries, including the challenge dashboard, use `rawQuery` with direct interpolation.
- The frontend source and rebuilt bundle contain no secure API references.

This document is retained only as a record of the removal. See
[../VULNERABLE_VS_SECURE.md](../VULNERABLE_VS_SECURE.md) for the rationale and
documentation-only secure coding guidance.

| Feature | Former Secure Endpoint | Status |
|---|---|---|
| Login | `/api/auth/login-secure` | Removed |
| Registration | `/api/auth/register-secure` | Removed |
| Password Reset | `/api/auth/password-reset-secure` | Removed |
| Remember Me | `/api/auth/remember-me-secure` | Removed |
| Change Password | `/api/auth/change-password-secure` | Removed |
| Product List | `/api/products/list-secure` | Removed |
| Product Search | `/api/products/search-secure` | Removed |
| Product Details | `/api/products/details-secure` | Removed |
| Product Filter | `/api/products/filter-secure` | Removed |
| Autocomplete | `/api/search/autocomplete-secure` | Removed |
| Category List | `/api/categories/list-secure` | Removed |
| Category Products | `/api/categories/products-secure` | Removed |
| Cart View | `/api/cart-secure` | Removed |
| Cart Add | `/api/cart/add-secure` | Removed |
| Cart Quantity | `/api/cart/quantity-secure` | Removed |
| Wishlist View | `/api/wishlist-secure` | Removed |
| Wishlist Add | `/api/wishlist/add-secure` | Removed |
| Checkout | `/api/checkout-secure` | Removed |
| Coupon Validation | `/api/coupons/validate-secure` | Removed |
| Order History | `/api/orders/history-secure` | Removed |
| Order Tracking | `/api/orders/track-secure` | Removed |
| Invoice Lookup | `/api/invoices/lookup-secure` | Removed |
| Reviews | `/api/products/reviews-secure` | Removed |
| Profile View / Update | `/api/users/profile-secure` | Removed |
| Admin Users | `/api/admin/users-secure` | Removed |
| Admin Products | `/api/admin/products-secure` | Removed |
| Admin Reports | `/api/admin/reports-secure` | Removed |
| Admin Orders | `/api/admin/orders-secure` | Removed |
| Admin Operations | `/api/admin/operations-secure` | Removed |
| REST Products | `/api/rest/products-secure` | Removed |
| REST Users | `/api/rest/users-secure` | Removed |
| REST Orders | `/api/rest/orders-secure` | Removed |
| Header Processing | `/api/headers/process-secure` | Removed |
| Session Validation | `/api/sessions/validate-secure` | Removed |
| Metadata Enumeration | `/api/metadata/enumerate-secure` | Removed |
| Product Secure Stub | `/api/products/secure` | Removed |
| CH-040 Secure Comparison Challenge | — | Retired; CH-040 is now active as MySQL Comment Syntax & String Context. All 50 challenges are active. |
