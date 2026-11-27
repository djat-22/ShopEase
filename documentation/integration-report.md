# ShopEase Integration Report

## Scope

Main storefront: `frontend/src` (React + Vite), rebuilt into `frontend/dist`.
Backend: Node/Express (`backend/server.js`), MariaDB lab database `shopease_lab`.
Database target verified as **MariaDB 11.8.6-MariaDB-6**.

Only vulnerable routes exist in the application. Secure route registrations,
secure handler functions, the `safeQuery` helper, and the secure product stub were
removed. Secure coding guidance is documentation-only in
[../VULNERABLE_VS_SECURE.md](../VULNERABLE_VS_SECURE.md).

## Endpoint totals

- Backend API registrations in `backend/server.js`: **64**
- Unique API paths: **61**
- Active challenges: **50** (`CH-001`–`CH-050`)
- Executable lab test cases: **63**
- Storefront data: 59 products, 10 categories, 26 baseline users (plus disposable test users)

## Frontend pages mapped

Home, Products, Product Details, Search, Categories, Cart, Checkout, Orders,
Wishlist, Reviews, Login, Register, Password Reset, Settings, Change Password,
Profile, Admin, Admin Dashboard, and Challenges. Challenge cards link to the
plain storefront page that calls each vulnerable endpoint; payloads are typed
into the site's own forms with clean URLs (no `?challenge=` parameter).
The former Lab Dashboard (`/lab`) and Test Runner (`/lab/tests`) were removed;
automated testing now runs via the CLI and `/api/lab/tests*` HTTP API.

## Verification performed

### Static checks

- `grep` of `frontend/src` and rebuilt `frontend/dist/assets` found **zero**
  `/api/...-secure` references.
- `grep` of active `backend/` JavaScript found no `safeQuery`, `*Secure` handlers,
  or `-secure` route registrations.
- All storefront API calls use `frontend/src/utils/vulnerableApi.js` or the challenge
  dashboard helpers. No duplicate API path registrations were introduced.
- `frontend npm run build` completed successfully (120 modules transformed, no errors).

### HTTP checks (live server on `http://127.0.0.1:8080`)

| Area | Result |
|---|---|
| Product list / search / details / filter | 200 |
| Auth login GET fallback, register, password reset, change password, remember me | Reachable with expected success/negative statuses |
| Session validation with cookie/query token | 200 for injected session, 401 without token |
| Category list / category products | 200 |
| Cart view / add / quantity / remove | 200 after lab migration |
| Wishlist view / add / remove | 200 |
| Coupon validation / checkout | 200 or lab-controlled error where expected |
| Orders / tracking / invoice lookup | 200 or controlled dbError |
| Reviews / profile / profile second-order | 200 |
| Admin users / products / reports / orders / operations | 200 or controlled dbError |
| REST products / users / orders / filter | 200 |
| Headers / metadata enumerate / DBMS / OOB | 200; OOB uses local `oob_callbacks` only |
| Advanced second-order and GROUP BY routes | 200 |
| Challenge list / catalog / detail / progress / leaderboard / scoreboard | 200; 50 active challenges; solved state detected automatically |
| Former secure endpoints | 404 JSON — removed, not served as SPA HTML |
| Automated SQLi suite | 63/63 PASS with saved JSON evidence |

### Test runner evidence

The runner executes real HTTP requests, records status/timing/response excerpts,
and writes `tests/sqli/reports/latest.json` plus timestamped reports. The verified
full run reported:

```text
Total 63 | PASS 63 | FAIL 0
```

Category breakdown: classic 11/11, union 5/5, error 4/4, boolean 5/5, time 4/4,
second-order 5/5, auth 5/5, advanced 9/9, database-specific 5/5, regression 6/6,
secure-absence 4/4.

### Console / server errors

- Browser console: no browser automation was available; the production bundle
  builds cleanly and API calls are wrapped with error handling. No secure endpoints
  are present in the bundle.
- Node/Express: server starts cleanly after database connectivity is confirmed.
- MariaDB: expected raw-query errors are surfaced for error-based challenges; no
  uncaught application errors were observed during the full test run.

## Secure implementation removal

- All `-secure` route registrations were removed from `backend/server.js`.
- All `*Secure` handler functions were removed from `backend/routes/`.
- `safeQuery` was removed from `backend/database/connection.js`.
- Challenge dashboard queries use `rawQuery`; CH-040 was repurposed as an active
  MySQL comment syntax challenge instead of a secure comparison.
- Removed API paths return `404 {"error":"Endpoint not found"}` instead of the SPA fallback.

## Known lab-only constraints

- No routes for logout, cart clear, order cancellation, image upload, or contact
  submission; those UI actions remain client-only.
- Cart removal and wishlist removal are now real vulnerable POST endpoints.
- The cart API is tied to the lab session `shopease-frontend`.
- `admin/operations` is registered POST but reads `req.query.param`; the frontend
  uses POST with a query parameter to match the implementation.
- Time-based tests use controlled `SLEEP(2)` payloads with a 4-second query timeout.
- OOB testing is simulated locally; no external systems are contacted.
