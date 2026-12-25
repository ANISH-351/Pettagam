#!/usr/bin/env bash
# One-time local database setup for Pettagam, on this computer's MariaDB service.
#
#   bash scripts/setup-local-db.sh
#
# It asks for your computer (sudo) password, then:
#   1. deletes the old `pettagam` database (and `pettagam_shadow`), after showing what is in it,
#   2. creates both again, empty, in utf8mb4 (needed for Tamil text),
#   3. (re)creates the `pettagam` login with a new random password, allowed only on those two databases,
#   4. writes that password into .env (DATABASE_URL and SHADOW_DATABASE_URL). It is never printed.
#
# Afterwards: npm run db:deploy && npm run seed

set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  echo "No .env file here. Copy .env.example to .env first."
  exit 1
fi

echo "MariaDB needs your computer password (sudo) to create databases and logins."
sudo -v

TABLES=$(sudo mariadb -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'pettagam'")
if [ "$TABLES" -gt 0 ]; then
  echo
  echo "The old 'pettagam' database has $TABLES table(s) (name, approximate rows):"
  sudo mariadb -N -e "SELECT CONCAT('  ', table_name, '  ', IFNULL(table_rows, 0)) FROM information_schema.tables WHERE table_schema = 'pettagam' ORDER BY table_name"
  read -r -p "Delete it and start empty? This can't be undone. Type yes: " ANSWER
  if [ "$ANSWER" != "yes" ]; then
    echo "Nothing changed."
    exit 1
  fi
fi

# Hex only, so it never needs URL-encoding inside DATABASE_URL.
PASSWORD=$(openssl rand -hex 24)

# The SQL goes in through stdin, so the password never shows up in the process list.
sudo mariadb <<SQL
DROP DATABASE IF EXISTS pettagam;
DROP DATABASE IF EXISTS pettagam_shadow;
CREATE DATABASE pettagam CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE pettagam_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE OR REPLACE USER 'pettagam'@'localhost' IDENTIFIED BY '${PASSWORD}';
GRANT ALL PRIVILEGES ON pettagam.* TO 'pettagam'@'localhost';
GRANT ALL PRIVILEGES ON pettagam_shadow.* TO 'pettagam'@'localhost';
SQL

DB_URL="mysql://pettagam:${PASSWORD}@localhost:3306/pettagam"
SHADOW_URL="mysql://pettagam:${PASSWORD}@localhost:3306/pettagam_shadow"
if grep -q '^DATABASE_URL=' .env; then
  sed -i "s|^DATABASE_URL=.*|DATABASE_URL=\"${DB_URL}\"|" .env
else
  echo "DATABASE_URL=\"${DB_URL}\"" >> .env
fi
if grep -q '^SHADOW_DATABASE_URL=' .env; then
  sed -i "s|^SHADOW_DATABASE_URL=.*|SHADOW_DATABASE_URL=\"${SHADOW_URL}\"|" .env
else
  echo "SHADOW_DATABASE_URL=\"${SHADOW_URL}\"" >> .env
fi

echo
echo "Done: empty 'pettagam' and 'pettagam_shadow' databases, and a new 'pettagam' login."
echo "The password is saved in .env. Next: npm run db:deploy && npm run seed"
