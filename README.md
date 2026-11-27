# ShopEase — SQLi Training Lab

ShopEase is a deliberately vulnerable e-commerce application used for SQL injection training.

## Recommended: standalone Docker (all-in-one image)

The `Dockerfile` is self-contained. It:

- builds the React frontend,
- installs the Express backend,
- bundles MariaDB,
- ships all SQL files needed to initialize the lab.

No separate database container, `docker-compose`, or host-side `npm run build` is required.

### Defaults baked into the image

| Setting | Value |
| --- | --- |
| App port | `8000` (`HOST=0.0.0.0`) |
| Embedded MariaDB port in container | `3306` |
| Embedded MariaDB port on host | `3307` |
| Database name | `shopease_lab` |
| App DB user | `shopease_lab` / `LabPass123!` |
| Setup DB user (entrypoint only) | `shopease_setup` / `SetupPass123!` |
| JWT secret | `shopease-lab-secret` |

The setup user has `ALL PRIVILEGES ... WITH GRANT OPTION` and is used only on first start to create the schema, seed data, lab users, and grants. The app itself connects as the low-privilege `shopease_lab` user.

### Build and start

```bash
cd /home/diya/ShopEase

# Remove an old container with the same name, if present
docker rm -f shopease 2>/dev/null

docker build -t shopease .
docker run -d --name shopease \
  -p 8000:8000 \
  -p 3307:3306 \
  shopease

# Wait until DB setup and the backend are actually ready
until curl -sf http://127.0.0.1:8000/api/challenges >/dev/null; do sleep 1; done

curl http://127.0.0.1:8000/api/challenges
```

`docker run -d` returns immediately, but the container still has to start MariaDB and apply the SQL files before the backend listens on port `8000`. Without the wait loop, an immediate request can fail with `Connection reset by peer`.

### Open the app

- Storefront: `http://127.0.0.1:8000`
- From another machine on the network: `http://192.168.2.163:8000`
- Login: `http://127.0.0.1:8000/login`
- Admin login: `admin@shopease.com` / `admin`
- Manage Users: `http://127.0.0.1:8000/admin` — shows all **12 users** (2 admins + 10 customers); click a row for full details
- Challenges: `http://127.0.0.1:8000/challenges` — progress is reset on every container start/restart
- `/admin/panel` redirects to `/admin`, so the user table and details live in one place only

The 10 customer credentials are stored in `random_users_credentials.txt`.

### Stop, restart, and inspect

```bash
# Restart (keeps DB data, resets challenge progress)
docker restart shopease

# Stop and remove the container
docker stop shopease && docker rm shopease

# Status
docker ps --filter name=shopease

# Logs
docker logs shopease

# Inspect users with the setup account
docker exec shopease sh -c \
  'MYSQL_PWD=SetupPass123! mariadb -ushopease_setup shopease_lab -e "SELECT id,email,role FROM users ORDER BY id"'
```

Removing the container also removes its embedded database. To keep database state across container removal, add a volume:

```bash
docker run -d --name shopease \
  -p 8000:8000 \
  -p 3307:3306 \
  -v shopease_db:/var/lib/mysql \
  shopease
```

Any default can be overridden with `-e`, for example:

```bash
docker run -d --name shopease \
  -p 8000:8000 -p 3307:3306 \
  -e JWT_SECRET=my-secret \
  shopease
```

If `DB_HOST` is set to anything other than `127.0.0.1` or `localhost`, the embedded MariaDB is skipped and the backend uses that external database instead.

## Docker Compose (alternative)

`docker-compose.yml` uses a separate `mysql:8.0` service instead of the embedded MariaDB. It mounts the same SQL files into the database container and uses a named `db_data` volume.

```bash
cd /home/diya/ShopEase

docker compose up --build -d
docker compose ps

until curl -sf http://127.0.0.1:8000/api/challenges >/dev/null; do sleep 1; done
```

In this mode the app is still on `http://127.0.0.1:8000` and MySQL is still exposed on host port `3307`.

```bash
# Restart (resets challenge progress)
docker compose restart

# Stop and remove containers/network (volume is kept)
docker compose down
```

Do not run the standalone container and the compose stack at the same time: both publish host port `3307`.

## Local Node.js + MySQL (optional)

1. One-time bootstrap: create the setup user if it does not exist yet. Use any MySQL admin account. On many Linux installs `sudo mysql` works even when `mysql -u root -p` does not:

   ```bash
   sudo mysql <<'SQL'
   CREATE USER IF NOT EXISTS 'shopease_lab'@'localhost' IDENTIFIED BY 'LabPass123!';
   CREATE USER IF NOT EXISTS 'shopease_lab'@'%' IDENTIFIED BY 'LabPass123!';
   ALTER USER 'shopease_lab'@'localhost' IDENTIFIED BY 'LabPass123!';
   ALTER USER 'shopease_lab'@'%' IDENTIFIED BY 'LabPass123!';
   GRANT SELECT, INSERT, UPDATE, DELETE ON shopease_lab.* TO 'shopease_lab'@'localhost';
   GRANT SELECT, INSERT, UPDATE, DELETE ON shopease_lab.* TO 'shopease_lab'@'%';

   CREATE USER IF NOT EXISTS 'shopease_setup'@'localhost' IDENTIFIED BY 'SetupPass123!';
   CREATE USER IF NOT EXISTS 'shopease_setup'@'%' IDENTIFIED BY 'SetupPass123!';
   ALTER USER 'shopease_setup'@'localhost' IDENTIFIED BY 'SetupPass123!';
   ALTER USER 'shopease_setup'@'%' IDENTIFIED BY 'SetupPass123!';
   GRANT ALL PRIVILEGES ON *.* TO 'shopease_setup'@'localhost' WITH GRANT OPTION;
   GRANT ALL PRIVILEGES ON *.* TO 'shopease_setup'@'%' WITH GRANT OPTION;
   FLUSH PRIVILEGES;
   SQL
   ```

   The `ALTER USER` lines matter: if the account already exists with socket authentication, `CREATE USER IF NOT EXISTS` will not change it and password login will fail with `ERROR 1698`.

   If `sudo mysql` is unavailable, run the same SQL with the admin account you do have, for example `mysql -u <admin> -p < bootstrap.sql`.

2. Create the database and apply all lab SQL files in order as the setup user (do **not** use `root`; `schema.sql` drops/recreates `shopease_lab`, so only run this against the disposable lab database):

   ```bash
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup < database/mysql/schema.sql
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup shopease_lab < database/mysql/seed.sql
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup shopease_lab < database/mysql/images.sql
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup shopease_lab < database/mysql/docker-init.sql
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup shopease_lab < database/mysql/migrate-sqli-lab.sql
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup shopease_lab < database/mysql/seed-challenges.sql
   MYSQL_PWD='SetupPass123!' mysql -u shopease_setup shopease_lab < database/mysql/zz-migrate-challenge-payload.sql
   ```

   `MYSQL_PWD` is used instead of `-p` so the `!` in the password is not interpreted by the shell.

3. Configure `backend/.env` with the **app** user (`shopease_lab` / `LabPass123!`), `PORT`, and `JWT_SECRET`.

4. Start the backend:

   ```bash
   cd backend && npm install && npm start
   ```

5. Build the frontend (the backend serves `frontend/dist`):

   ```bash
   cd frontend && npm install && npm run build
   ```

6. Open `http://127.0.0.1:8080` (or the `PORT` configured in `backend/.env`).

## Seed data

- IDs `1–2`: admin accounts (`admin@shopease.com`, `admin2@shopease.com`)
- IDs `3–12`: 10 random customer accounts
- Plaintext customer passwords: `random_users_credentials.txt`
- Challenge progress is cleared by the backend on every startup.

## Testing

```bash
node tests/sqli/run.js all
```

## Notes

- Localhost-only training lab. Do not expose publicly.
- SQL errors are intentionally disclosed for training.
- When using Docker, change source code and then rebuild the image with `docker build -t shopease .` before starting the container again.
