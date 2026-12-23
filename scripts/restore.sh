#!/bin/sh
set -eu

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <path-to-backup.sql.gz>"
  exit 1
fi

BACKUP_FILE="$1"
if [ ! -f "${BACKUP_FILE}" ]; then
  echo "Error: Backup file not found: ${BACKUP_FILE}"
  exit 1
fi

echo "[Restore] Restoring ${BACKUP_FILE} into ${PGDATABASE:-onalar_dokoni}..."
gunzip -c "${BACKUP_FILE}" | psql -v ON_ERROR_STOP=1
echo "[Restore] Database restored successfully."
