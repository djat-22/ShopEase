# Installation Guide (compatibility copy)

The authoritative installation guide is **[../INSTALLATION.md](../INSTALLATION.md)**.

Key corrections from the older copy:

- The API/SPA base URL is **http://127.0.0.1:8080**, not port 3000.
- The verified database is **MariaDB 11.8.6**; MySQL 8.0 notes are in
  [../DATABASE.md](../DATABASE.md).
- There is no `/api/health` endpoint. Use
  `GET /api/products/list?limit=1` as a readiness check.
- After `schema.sql`, `seed.sql`, and `images.sql`, apply
  `database/mysql/migrate-sqli-lab.sql` to activate all 50 challenges.
- The backend binds to `127.0.0.1` by default (`HOST` environment variable).

Quick setup:

```bash
cd /home/diya/ShopEase
mysql -h 127.0.0.1 -P 3306 -u root -p < database/mysql/schema.sql
mysql -h 127.0.0.1 -P 3306 -u root -p shopease_lab < database/mysql/seed.sql
mysql -h 127.0.0.1 -P 3306 -u root -p shopease_lab < database/mysql/images.sql
mysql -h 127.0.0.1 -P 3306 -u root -p shopease_lab < database/mysql/migrate-sqli-lab.sql

cd backend && npm install && npm start
cd ../frontend && npm install && npm run build
```

Run `cd backend && npm run test:sqli` to verify 63/63 executable tests.
