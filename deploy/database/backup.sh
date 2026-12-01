#!/usr/bin/env bash
# Back up the production database to an encrypted file on this machine, outside Layerbase.
#
# Usage, from the repository root (Git Bash on Windows, or any Linux/macOS shell):
#   deploy/database/backup.sh [env-file]
#
# env-file   DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD of the database to back up
#            (default: backend/.env.production). The dump runs in the mariadb:11.8 image
#            over TLS with the server's certificate checked.
# Passphrase BACKUP_PASSPHRASE, or asked for (twice). Without it the file can't be read,
#            so keep it in your password manager.
# Output     backups/<database>-<UTC time>.sql.gz.enc (AES-256, gitignored). Copy it off
#            this machine too (cloud drive, USB): see docs/disaster-recovery.md.
#
# It wakes a sleeping database, so run it by hand (after admin sessions), not on a timer.
set -euo pipefail

env_file="${1:-backend/.env.production}"
out_dir="${BACKUP_DIR:-backups}"
[[ -f "$env_file" ]] || { echo "No env file at $env_file" >&2; exit 1; }

if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
  read -rsp "Backup passphrase: " BACKUP_PASSPHRASE; echo
  read -rsp "Repeat it: " again; echo
  [[ "$BACKUP_PASSPHRASE" == "$again" ]] || { echo "Passphrases differ." >&2; exit 1; }
fi
[[ ${#BACKUP_PASSPHRASE} -ge 12 ]] || { echo "Use a passphrase of 12+ characters." >&2; exit 1; }
export BACKUP_PASSPHRASE

db_name="$(grep -E '^DB_NAME=' "$env_file" | cut -d= -f2-)"
mkdir -p "$out_dir"
out="$out_dir/${db_name:-database}-$(date -u +%Y%m%dT%H%M%SZ).sql.gz.enc"
partial="$out.partial"
trap 'rm -f "$partial"' EXIT

echo "Dumping ${db_name:-the database} ..."
# No --databases: the dump has no CREATE DATABASE / USE, so it restores into any name.
# The password goes in through MYSQL_PWD, never on a command line.
MSYS_NO_PATHCONV=1 docker run --rm --env-file "$env_file" mariadb:11.8 sh -c '
  MYSQL_PWD="$DB_PASSWORD" exec mariadb-dump \
    --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" \
    --ssl --ssl-verify-server-cert \
    --single-transaction --routines --triggers --events --hex-blob \
    "$DB_NAME"' \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -pass env:BACKUP_PASSPHRASE -out "$partial"

# A dump that stopped half way has no closing line: check it decrypts and is complete.
last_line="$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE \
  -in "$partial" | gunzip | tail -n 1)"
[[ "$last_line" == "-- Dump completed"* ]] || { echo "The dump is incomplete." >&2; exit 1; }

mv "$partial" "$out"
trap - EXIT
echo "Saved $out ($(du -h "$out" | cut -f1)). Copy it off this machine as well."
