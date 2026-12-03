#!/bin/sh
# Backup periodico del database PostgreSQL tramite pg_dump, con retention.
# Pensato per girare nel servizio "backup" di docker-compose.yml.
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
INTERVAL_HOURS="${BACKUP_INTERVAL_HOURS:-24}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

if [ -z "${DATABASE_URL:-}" ]; then
	echo "[backup] DATABASE_URL non impostata" >&2
	exit 1
fi

mkdir -p "$BACKUP_DIR"

while true; do
	ts="$(date -u +%Y%m%dT%H%M%SZ)"
	file="$BACKUP_DIR/${APP_NAME:-glicemate}-$ts.sql.gz"
	echo "[backup] dump -> $file"
	# --clean --if-exists rende il dump ripristinabile su un DB esistente.
	pg_dump --clean --if-exists --no-owner "$DATABASE_URL" | gzip >"$file"
	echo "[backup] completato ($(du -h "$file" | cut -f1))"

	# Rimuove i dump piu' vecchi della retention.
	find "$BACKUP_DIR" -name '*.sql.gz' -mtime +"$RETENTION_DAYS" -delete

	sleep $((INTERVAL_HOURS * 3600))
done
