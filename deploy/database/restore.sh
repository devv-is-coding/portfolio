#!/usr/bin/env bash
# Restore an encrypted backup (from backup.sh) into an EMPTY database.
#
# Usage, from the repository root:
#   deploy/database/restore.sh <backup file> <env-file>
#
# env-file   The TARGET: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, and DB_SSL=true
#            for a database reached over the internet (certificate checked). The database
#            must exist and have no tables: anything else is refused, so a restore can
#            never overwrite live data. A local Docker database is reached as
#            DB_HOST=host.docker.internal, DB_PORT=3307.
# Passphrase BACKUP_PASSPHRASE, or asked for.
#
# Then follow docs/disaster-recovery.md (migrations check, settings, site checks).
set -euo pipefail

backup="${1:-}"
env_file="${2:-}"
[[ -f "$backup" && -f "$env_file" ]] || {
  echo "Usage: deploy/database/restore.sh <backup file> <env-file>" >&2; exit 1; }

if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
  read -rsp "Backup passphrase: " BACKUP_PASSPHRASE; echo
fi
export BACKUP_PASSPHRASE

# Runs the mariadb client in Docker against the target; reads SQL from stdin.
target() {
  MSYS_NO_PATHCONV=1 docker run --rm -i --env-file "$env_file" \
    --add-host=host.docker.internal:host-gateway mariadb:11.8 sh -c '
    if [ "${DB_SSL:-false}" = "true" ]; then tls="--ssl --ssl-verify-server-cert"
    else tls="--skip-ssl"; fi
    MYSQL_PWD="$DB_PASSWORD" exec mariadb $tls \
      --host="$DB_HOST" --port="$DB_PORT" --user="$DB_USER" "$@" "$DB_NAME"' sh "$@"
}

tables="$(echo "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE();" \
  | target --batch --skip-column-names)"
[[ "$tables" == "0" ]] || {
  echo "The target database has $tables tables. Restore only into an empty database." >&2; exit 1; }

echo "Restoring $backup ..."
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -pass env:BACKUP_PASSPHRASE -in "$backup" \
  | gunzip \
  | target

tables="$(echo "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE();" \
  | target --batch --skip-column-names)"
echo "Restored: $tables tables. Next: docs/disaster-recovery.md, step 4."
