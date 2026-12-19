#!/bin/sh
# Load a backup into a NEW database. The live database is never touched.
#   restore qualitypulse-2026-01-31.sql.gz.gpg [new_database_name]
set -eu
set -o pipefail

: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE in .env}"

file="/backups/$(basename "${1:?Give the name of a file in the backups folder}")"
target="${2:-qualitypulse_restore}"
[ -f "$file" ] || { echo "No such backup: $file" >&2; exit 1; }

decrypt() {
  mkdir -p /tmp/gnupg && chmod 700 /tmp/gnupg
  gpg --homedir /tmp/gnupg --batch --quiet --pinentry-mode loopback --passphrase-fd 3 \
    --decrypt "$file" 3<<EOF
$BACKUP_PASSPHRASE
EOF
}

# Check the passphrase and the file before creating anything.
decrypt | gunzip >/dev/null

# Fails if the database already exists, so nothing can be overwritten.
createdb "$target"
decrypt | gunzip | psql --quiet --set ON_ERROR_STOP=1 --single-transaction --dbname "$target" >/dev/null

echo "Restored into database '$target'."
