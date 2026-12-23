#!/bin/sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
FILENAME="onalar_dokoni_${TIMESTAMP}.sql.gz"
TARGET="${BACKUP_DIR}/${FILENAME}"

mkdir -p "${BACKUP_DIR}"
echo "[Backup] Starting PostgreSQL backup -> ${TARGET}"
pg_dump --no-owner --no-acl | gzip > "${TARGET}"
echo "[Backup] Completed: $(du -h "${TARGET}" | cut -f1)"

# Retention cleanup
find "${BACKUP_DIR}" -type f -name "onalar_dokoni_*.sql.gz" -mtime +"${RETENTION_DAYS}" -delete
echo "[Backup] Old backups older than ${RETENTION_DAYS} days cleaned."
