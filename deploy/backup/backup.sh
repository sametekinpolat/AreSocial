#!/bin/sh
# Database backups (#249).
#   backup.sh loop   every day at BACKUP_HOUR (default 3, server time)
#   backup.sh once   one backup now
# Keeps BACKUP_KEEP_DAYS (default 7) in /backups. When BACKUP_REMOTE is set
# (an rclone remote and path, e.g. offsite:aresocial-backups, configured
# with RCLONE_CONFIG_* variables in backup.env), each file is copied there too.
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
HOUR="${BACKUP_HOUR:-3}"

backup() {
  file="/backups/aresocial-$(date +%Y%m%d-%H%M%S).dump"
  echo "$(date) backing up to $file"
  # Custom format: compressed, and pg_restore can restore it selectively.
  pg_dump --format=custom --no-owner --file="$file.partial"
  mv "$file.partial" "$file"
  find /backups -name 'aresocial-*.dump' -mtime +"$KEEP_DAYS" -delete
  if [ -n "${BACKUP_REMOTE:-}" ]; then
    rclone copy "$file" "$BACKUP_REMOTE" && echo "$(date) copied to $BACKUP_REMOTE"
    rclone delete "$BACKUP_REMOTE" --min-age "${KEEP_DAYS}d" --include 'aresocial-*.dump' || true
  fi
  echo "$(date) done"
}

case "${1:-loop}" in
  once) backup ;;
  loop)
    while true; do
      # Seconds until the next HOUR:00. Leading zeros are dropped, or the
      # shell would read 08 and 09 as octal.
      h=$(date +%H); m=$(date +%M); s=$(date +%S)
      since_midnight=$(( ${h#0} * 3600 + ${m#0} * 60 + ${s#0} ))
      wait=$(( HOUR * 3600 - since_midnight ))
      [ "$wait" -le 0 ] && wait=$(( wait + 86400 ))
      sleep "$wait"
      backup || echo "$(date) backup FAILED"
    done
    ;;
  *) echo "usage: backup.sh loop|once" >&2; exit 2 ;;
esac
