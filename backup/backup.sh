#!/bin/sh
# Encrypted nightly database backup, kept for 14 days.
#   backup       run for ever: one backup a day, after 02:00 Indian time
#   backup now   take one backup immediately and stop
set -u
set -o pipefail

DIR=/backups
KEEP_DAYS=14
export TZ=IST-5:30

: "${BACKUP_PASSPHRASE:?Set BACKUP_PASSPHRASE in .env}"

log() {
  echo "$(date '+%Y-%m-%d %H:%M') backup: $*"
}

take_backup() {
  file="$DIR/qualitypulse-$(date +%F).sql.gz.gpg"
  mkdir -p /tmp/gnupg && chmod 700 /tmp/gnupg
  # The passphrase goes in on file descriptor 3 so it never shows in the process list.
  if pg_dump --no-owner | gzip | gpg --homedir /tmp/gnupg --batch --quiet --yes \
    --pinentry-mode loopback --passphrase-fd 3 --symmetric --cipher-algo AES256 \
    --output "$file.tmp" 3<<EOF
$BACKUP_PASSPHRASE
EOF
  then
    mv "$file.tmp" "$file"
    log "wrote $(basename "$file")"
    # Old backups go only after a new one has been written.
    find "$DIR" -name 'qualitypulse-*.sql.gz.gpg' -mtime +$((KEEP_DAYS - 1)) -delete
  else
    rm -f "$file.tmp"
    log "FAILED, older backups are kept"
    return 1
  fi
}

if [ "${1:-}" = "now" ]; then
  take_backup
  exit
fi

while true; do
  today="$DIR/qualitypulse-$(date +%F).sql.gz.gpg"
  any=$(find "$DIR" -name 'qualitypulse-*.sql.gz.gpg' | head -n 1)
  hour=$(date +%H)
  # The very first backup is taken at once; after that, one each day from 02:00.
  if [ -z "$any" ] || { [ ! -f "$today" ] && [ "${hour#0}" -ge 2 ]; }; then
    take_backup || true
  fi
  sleep 900
done
