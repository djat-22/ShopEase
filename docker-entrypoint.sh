#!/bin/sh
# ShopEase container entrypoint.
# - Uses the embedded MariaDB when DB_HOST is localhost/127.0.0.1.
# - Uses an external database (docker-compose `db` service) otherwise.
# - A dedicated setup user creates the schema, seeds, lab users and grants.
set -e

DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"
DB_USER="${DB_USER:-shopease_lab}"
DB_PASSWORD="${DB_PASSWORD:-LabPass123!}"
DB_NAME="${DB_NAME:-shopease_lab}"
DB_SETUP_USER="${DB_SETUP_USER:-shopease_setup}"
DB_SETUP_PASSWORD="${DB_SETUP_PASSWORD:-SetupPass123!}"

export DB_HOST DB_PORT DB_USER DB_PASSWORD DB_NAME

start_local_db() {
  echo "[entrypoint] Starting embedded MariaDB on ${DB_HOST}:${DB_PORT}"

  mkdir -p /run/mysqld /var/lib/mysql
  chown -R mysql:mysql /run/mysqld /var/lib/mysql

  if [ ! -d /var/lib/mysql/mysql ]; then
    mariadb-install-db --user=mysql --datadir=/var/lib/mysql >/dev/null 2>&1
  fi

  mariadbd \
    --user=mysql \
    --datadir=/var/lib/mysql \
    --socket=/run/mysqld/mysqld.sock \
    --bind-address=0.0.0.0 \
    --port="${DB_PORT}" \
    --skip-networking=0 \
    --skip-name-resolve \
    >/var/log/mariadb.log 2>&1 &

  i=0
  until mariadb -uroot -e 'SELECT 1' >/dev/null 2>&1; do
    i=$((i + 1))
    if [ "$i" -gt 60 ]; then
      echo "[entrypoint] MariaDB failed to start" >&2
      cat /var/log/mariadb.log >&2
      exit 1
    fi
    sleep 1
  done

  # Dedicated administrative user for all lab setup (schema, seeds, grants).
  mariadb -uroot <<SQL
CREATE USER IF NOT EXISTS '${DB_SETUP_USER}'@'localhost' IDENTIFIED BY '${DB_SETUP_PASSWORD}';
CREATE USER IF NOT EXISTS '${DB_SETUP_USER}'@'%' IDENTIFIED BY '${DB_SETUP_PASSWORD}';
GRANT ALL PRIVILEGES ON *.* TO '${DB_SETUP_USER}'@'localhost' WITH GRANT OPTION;
GRANT ALL PRIVILEGES ON *.* TO '${DB_SETUP_USER}'@'%' WITH GRANT OPTION;
FLUSH PRIVILEGES;
SQL

  setup_sql() {
    MYSQL_PWD="${DB_SETUP_PASSWORD}" mariadb -u"${DB_SETUP_USER}" "$@"
  }

  # Initialize the lab only once.
  if ! setup_sql -Nse \
      "SELECT 1 FROM information_schema.tables WHERE table_schema='${DB_NAME}' AND table_name='users'" \
      | grep -q 1; then
    echo "[entrypoint] Initializing ${DB_NAME} database as ${DB_SETUP_USER}"
    for sql in \
      schema.sql \
      seed.sql \
      images.sql \
      docker-init.sql \
      migrate-sqli-lab.sql \
      seed-challenges.sql \
      zz-migrate-challenge-payload.sql; do
      echo "[entrypoint] Applying ${sql}"
      if [ "${sql}" = "schema.sql" ]; then
        setup_sql < "/app/database/mysql/${sql}"
      else
        setup_sql --database="${DB_NAME}" < "/app/database/mysql/${sql}"
      fi
    done
  else
    echo "[entrypoint] ${DB_NAME} already initialized; skipping seed"
  fi
}

case "$DB_HOST" in
  127.0.0.1|localhost)
    start_local_db
    ;;
  *)
    echo "[entrypoint] Using external database ${DB_HOST}:${DB_PORT}"
    ;;
esac

exec "$@"
