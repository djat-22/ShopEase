# ShopEase Vulnerable Endpoint Map

The main React storefront (`frontend/src`) is wired exclusively to the vulnerable routes below. Secure routes and handlers have been removed from the backend; no `-secure` route is referenced by the frontend source or the rebuilt `frontend/dist` bundle. `backend/server.js` currently registers 64 API methods across 61 unique paths, including the lab harness.

| Feature | HTTP Method | Vulnerable Endpoint | Frontend Page | Integration Status |
|---|---|---|---|---|
| Login | GET, POST | `/api/auth/login` | `Login.jsx` | Integrated (POST with GET fallback) |
| Registration | POST | `/api/auth/register` | `Register.jsx` | Integrated |
| Logout | — | — | `Profile.jsx` | No backend endpoint exists; client-only session clear |
| Forgot password | POST | `/api/auth/password-reset` | `PasswordReset.jsx` | Integrated |
| Reset password | POST | `/api/auth/password-reset` | `PasswordReset.jsx` | Integrated |
| Change password | POST | `/api/auth/change-password` | `Settings.jsx` | Integrated |
| Remember me cookie | GET | `/api/auth/remember-me` | `Login.jsx` | Integrated |
| Session validation | GET | `/api/sessions/validate` | `Login.jsx` | Integrated |
| Product listing | GET | `/api/products/list` | `Home.jsx`, `Products.jsx`, `Reviews.jsx` | Integrated |
| Product search | GET | `/api/products/search` | `Search.jsx` | Integrated |
| Product details | GET | `/api/products/details` | `ProductDetails.jsx` | Integrated |
| Product filtering | GET | `/api/products/filter` | `Products.jsx` | Integrated |
| Autocomplete | GET | `/api/search/autocomplete` | `Search.jsx` | Integrated |
| Search history | GET | `/api/search/history` | `Search.jsx` | Integrated |
| Out-of-band search stub | GET | `/api/search/oob` | `AdminDashboard.jsx` | Integrated |
| Category listing | GET | `/api/categories/list` | `Home.jsx`, `Products.jsx`, `Categories.jsx`, `useCategories.js` | Integrated |
| Category products | GET | `/api/categories/products` | `Categories.jsx` | Integrated |
| Cart view | GET | `/api/cart` | `Cart.jsx` | Integrated |
| Add to cart | POST | `/api/cart/add` | `ProductCard.jsx`, `ProductDetails.jsx` | Integrated |
| Update cart quantity | POST | `/api/cart/quantity` | `Cart.jsx` | Integrated |
| Remove cart item | POST | `/api/cart/remove` | `Cart.jsx` via `vulnerableApi.cartRemove` | Integrated |
| Clear cart | — | — | `Cart.jsx`, `Checkout.jsx` | No backend endpoint exists; client-only clear |
| Wishlist view | GET | `/api/wishlist` | `Wishlist.jsx` | Integrated |
| Add to wishlist | POST | `/api/wishlist/add` | `ProductDetails.jsx` | Integrated |
| Remove from wishlist | POST | `/api/wishlist/remove` | `Wishlist.jsx`, `ProductDetails.jsx` via `vulnerableApi.wishlistRemove` | Integrated |
| Checkout | POST | `/api/checkout` | `Checkout.jsx` | Integrated |
| Coupon validation | POST | `/api/coupons/validate` | `Checkout.jsx` | Integrated |
| Order history | GET | `/api/orders/history` | `Orders.jsx` | Integrated |
| Order details / tracking | GET | `/api/orders/track` | `Orders.jsx` | Integrated |
| Invoice lookup | GET | `/api/invoices/lookup` | `Orders.jsx` | Integrated |
| Order cancellation | — | — | `Orders.jsx` | No backend endpoint exists |
| View reviews | GET | `/api/products/reviews` | `ProductDetails.jsx`, `Reviews.jsx` | Integrated |
| Submit product review | POST | `/api/products/reviews` | `ProductDetails.jsx` | Integrated |
| View profile | GET | `/api/users/profile` | `Profile.jsx`, `Settings.jsx`, `Admin.jsx` | Integrated |
| Update profile | PUT | `/api/users/profile` | `Settings.jsx` | Integrated |
| Profile image upload | — | — | `Profile.jsx` | No backend endpoint exists |
| Product image upload | — | — | `Admin.jsx` | No backend endpoint exists |
| Contact form | — | — | — | No backend endpoint exists |
| Admin dashboard metrics | GET | `/api/rest/products`, `/api/rest/users`, `/api/rest/orders` | `AdminDashboard.jsx` | Integrated |
| Admin user management | GET | `/api/admin/users` | `Admin.jsx` | Integrated |
| Admin product management | GET | `/api/admin/products` | `Admin.jsx` | Integrated |
| Admin order management | GET | `/api/admin/orders` | `Admin.jsx` | Integrated |
| Admin reports | GET | `/api/admin/reports` | `Admin.jsx` | Integrated |
| Admin operations | POST | `/api/admin/operations` | `Admin.jsx` | Integrated |
| Header processing | GET | `/api/headers/process` | `AdminDashboard.jsx` | Integrated |
| Metadata enumeration | GET | `/api/metadata/enumerate` | `AdminDashboard.jsx` | Integrated |
| DBMS metadata stub | GET | `/api/metadata/dbms` | `AdminDashboard.jsx` | Integrated |
| REST product query | GET | `/api/rest/products` | `AdminDashboard.jsx` | Integrated |
| REST user query | GET | `/api/rest/users` | `AdminDashboard.jsx` | Integrated |
| REST order query | GET | `/api/rest/orders` | `AdminDashboard.jsx` | Integrated |
| Challenge list | GET | `/api/challenges` | `Challenges.jsx`, `AdminDashboard.jsx` | Integrated |
| Challenge detail | GET | `/api/challenges/:id` | `Challenges.jsx` | Integrated (Details button) |
| Challenge completion | automatic | storefront injection + detector response header | `Challenges.jsx` | Integrated |
| Challenge progress | GET | `/api/challenges/progress` | `Challenges.jsx` | Integrated |
| Challenge leaderboard | GET | `/api/challenges/leaderboard` | `Challenges.jsx`, `Profile.jsx`, `AdminDashboard.jsx` | Integrated |
| Challenge scoreboard | GET | `/api/challenges/scoreboard` | `Challenges.jsx` | Integrated |
| Challenge catalog (20-field metadata) | GET | `/api/challenges/catalog` | `Challenges.jsx` | Integrated |
| Stored search write | POST | `/api/search/save` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Stored search replay | GET | `/api/search/second-order` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Profile second-order replay | GET | `/api/users/profile/second-order` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Review second-order replay | GET | `/api/products/reviews/second-order` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Admin audit second-order replay | GET | `/api/admin/second-order` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Address save / lookup | POST, GET | `/api/addresses`, `/api/addresses/lookup` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| GROUP BY injection | GET | `/api/products/group` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Nested JSON filter | GET | `/api/rest/filter` | CLI / HTTP API via lab cases | Integrated (lab harness) |
| Lab test catalog | GET | `/api/lab/tests` | CLI / HTTP API | Integrated |
| Lab test execution | POST | `/api/lab/tests/run` | CLI / HTTP API | Integrated |
| Lab report list / latest | GET | `/api/lab/tests/reports`, `/api/lab/tests/reports/latest` | CLI / HTTP API | Integrated |
| Lab rerun-failed | POST | `/api/lab/tests/rerun-failed` | CLI / HTTP API | Integrated |

Notes:

- `adminOperations` is documented as POST in the route file but the vulnerable handler reads `req.query.param`; the frontend calls it with the query parameter required by the implementation.
- The backend does not define logout, cart clear, order cancellation, image upload, or contact endpoints. Those features remain client-only where possible and are listed above as missing rather than claimed as integrated.
- Cart removal now uses `POST /api/cart/remove`; wishlist removal now uses `POST /api/wishlist/remove`.
- The cart API is tied to the fixed lab session `shopease-frontend`.
- All 50 active challenges are served by the challenge catalog; CH-040 is active after `migrate-sqli-lab.sql`.
