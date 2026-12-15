#!/usr/bin/env bash
# Restores the database from a backup (#249). From /opt/aresocial:
#   ./scripts/restore.sh backups/aresocial-20261216-030000.dump
# Stops web and worker, replaces the whole database, starts them again.
# Test it on a copy first: see "Backups" in docs/deployment.md.
set -euo pipefail
cd "$(dirname "$0")/.."

FILE="${1:?usage: restore.sh <backup file>}"
[ -f "$FILE" ] || { echo "No such file: $FILE" >&2; exit 1; }
export IMAGE_TAG="$(cat .deployed-tag)"

read -r -p "Replace the staging database with $FILE? Type yes: " answer
[ "$answer" = "yes" ] || { echo "Nothing changed."; exit 0; }

docker compose stop web worker
docker compose exec -T postgres sh -c 'pg_restore --clean --if-exists --no-owner -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < "$FILE"
docker compose start web worker
echo "Restored $FILE."
