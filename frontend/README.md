# ShopEase Frontend

React 18 + Vite storefront for the ShopEase SQLi lab.

## Scripts

```bash
npm install      # install dependencies
npm run dev      # dev server on http://localhost:8000 (proxies /api -> :8080)
npm run build    # production build into dist/
npm run preview  # preview the production build
```

## How it talks to the API

- **Development:** Vite proxies `/api` to `http://localhost:8080` (see `vite.config.js`).
- **Production:** the backend serves `frontend/dist` directly, or the standalone nginx
  container proxies `/api` to the `backend` service.

## Pages

| Route | Page |
|---|---|
| `/` | Home (hero, categories, featured products) |
| `/products` | Product catalog with sorting and category links |
| `/categories/:id` | Products for one category |
| `/product/:id` | Product detail with description, image, stock |
| `/search` | Product search |
| `/cart` | Local cart with quantity controls |
| `/checkout` | Checkout form and order summary |
| `/wishlist` | Saved products |
| `/orders`, `/profile`, `/reviews` | Orders, profile, and reviews |
| `/login`, `/register` | Authentication forms |
| `/password-reset`, `/change-password`, `/settings` | Account flows |
| `/admin`, `/admin/dashboard` | Admin management and overview |
| `/challenges` | Minimal challenge list: title, one hint, and the frontend page / API path; links open plain storefront pages |

Payloads are typed into the site's own forms (Login, Search, Cart, etc.); there
is no injected tester panel and no `?challenge=` URL parameter. The former
`/lab` dashboard and `/lab/tests` browser runner were removed. Use
`node tests/sqli/run.js` or the `/api/lab/tests*` HTTP API for automated proof.

## Product images

Local images live in `public/images/products/` and are referenced from the
`product_images` table. The live lab verified 59/59 product JPGs returning HTTP 200.
No external placeholder service is required.

## Docker

Build and run only the frontend (expects a backend reachable at `http://backend:8080`
on the same Docker network):

```bash
docker build -t shopease-frontend .
docker run -p 8000:80 shopease-frontend
```

From the project root, `docker compose up --build` starts MySQL, the backend, and
this frontend together.
