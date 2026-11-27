# ShopEase — SQLi Training Lab

Deliberately vulnerable e-commerce application used for SQL injection training.

## Quick start (Docker)

The `Dockerfile` is self-contained: it builds the React frontend, installs the Express backend, bundles MariaDB, and applies all SQL files on first start.

Defaults: app `8000`, MariaDB `3307` on the host (`3306` in the container), database `shopease_lab`, app user `shopease_lab` / `LabPass123!`, setup user `shopease_setup` / `SetupPass123!` (entrypoint only).

```bash
cd /opt/ShopEase

docker build -t shopease .
docker run -d --name shopease -v shopease-db:/var/lib/mysql -p 8000:8000 -p 3307:3306 shopease

# Wait for DB setup + backend to finish
until curl -sf http://127.0.0.1:8000/api/challenges >/dev/null; do sleep 1; done
```

`docker run -d` returns before setup finishes. Use the wait loop to avoid `Connection reset by peer`.

The `shopease-db` volume stores the database, so users you create in the app survive container restarts and rebuilds. To wipe everything and start clean: `docker rm -f shopease && docker volume rm shopease-db`.

## Access

- Storefront: `http://127.0.0.1:8000`
- From the network: `http://192.168.2.163:8000`
- Admin login: `admin@shopease.com` / `admin`
- Manage Users: `/admin` — shows all **12 users** (2 admins + 10 customers); click a row for full details
- Challenges: `/challenges` — progress resets on every container start/restart
- Customer credentials: `random_users_credentials.txt`

## Control

```bash
docker restart shopease              # keeps DB, resets challenge progress
docker stop shopease && docker rm shopease   # keeps DB (shopease-db volume)
docker ps --filter name=shopease
docker logs shopease
```

## Docker Compose (optional)

Uses a separate `mysql:8.0` service and a `db_data` volume instead of the embedded MariaDB.

```bash
cd /opt/ShopEase
docker compose up --build -d
docker compose restart
docker compose down
```

Do not run the standalone container and Compose at the same time; both publish host port `3307`.

## Notes

- Lab only. Do not expose publicly.
- SQL errors are intentionally disclosed for training.
- After changing source code, rebuild with `docker build -t shopease .` — keep the same `-v shopease-db:/var/lib/mysql` flag.
