#!/bin/bash

# ==============================================================================
# DPST Admission System - Encrypted Backup Script
# ==============================================================================
# Dumps the PostgreSQL database and packs it with the uploaded applicant files and
# the system settings into one AES-256 encrypted archive.
#
# Requires pg_dump (package: postgresql-client), same major version as the server or newer.
# Settings are read from the environment, then from .env.local or .env:
#   BACKUP_PASSWORD  required, at least 16 characters. Keep a copy off this server:
#                    without it the backups cannot be opened.
#   BACKUP_DIR       default: <project>/backups
#   RETENTION_DAYS   default: 7
#
# Run every night at 02:00 (crontab -e), with the real project path:
#   0 2 * * * /bin/bash /path/to/project/scratch/backup.sh >> /var/log/dpst-backup.log 2>&1
#
# Open a backup:
#   BACKUP_PASSWORD=... openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSWORD \
#     -in dpst_backup_XXXX.tar.gz.enc | tar -xz
# Then restore db_dump.sql into an empty database with psql. An "unrecognized configuration
# parameter" error is harmless: it means pg_dump is newer than the server.
# ==============================================================================

set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

# Reads one value without executing the env file as shell code
env_value() {
    local name="$1" file line
    if [ -n "${!name:-}" ]; then
        echo "${!name}"
        return
    fi
    for file in .env.local .env; do
        [ -f "$file" ] || continue
        line="$(grep -E "^$name=" "$file" | tail -n 1 || true)"
        if [ -n "$line" ]; then
            echo "${line#*=}" | sed -E "s/^(['\"])(.*)\1\$/\2/"
            return
        fi
    done
}

# The migration role owns every table; the runtime role may not be able to dump them all
DUMP_URL="$(env_value MIGRATION_DATABASE_URL)"
DUMP_URL="${DUMP_URL:-$(env_value DATABASE_URL)}"
UPLOAD_ROOT="$(env_value UPLOAD_ROOT)"
BACKUP_DIR="$(env_value BACKUP_DIR)"
BACKUP_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"
RETENTION_DAYS="$(env_value RETENTION_DAYS)"
RETENTION_DAYS="${RETENTION_DAYS:-7}"
BACKUP_PASSWORD="$(env_value BACKUP_PASSWORD)"
export BACKUP_PASSWORD

fail() {
    echo "Error: $1" >&2
    exit 1
}
[ -n "$DUMP_URL" ] || fail "DATABASE_URL is not set"
[ -d "$UPLOAD_ROOT" ] || fail "UPLOAD_ROOT ($UPLOAD_ROOT) does not exist"
[ "${#BACKUP_PASSWORD}" -ge 16 ] || fail "BACKUP_PASSWORD must be at least 16 characters"
command -v pg_dump > /dev/null || fail "pg_dump is not installed"

umask 077
mkdir -p "$BACKUP_DIR"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

echo "[$(date)] Starting backup..."
pg_dump "$DUMP_URL" --no-owner -f "$TEMP_DIR/db_dump.sql"
cp -R "$UPLOAD_ROOT" "$TEMP_DIR/uploads"
if [ -f data/system-settings.json ]; then
    cp data/system-settings.json "$TEMP_DIR/"
fi

BACKUP_FILE="$BACKUP_DIR/dpst_backup_$(date +%Y%m%d_%H%M%S).tar.gz.enc"
tar -cz -C "$TEMP_DIR" . \
    | openssl enc -aes-256-cbc -salt -pbkdf2 -pass env:BACKUP_PASSWORD -out "$BACKUP_FILE.part"
mv "$BACKUP_FILE.part" "$BACKUP_FILE"

find "$BACKUP_DIR" -name "dpst_backup_*.tar.gz.enc" -mtime +"$RETENTION_DAYS" -delete
echo "[$(date)] Backup saved: $BACKUP_FILE"
