#!/bin/sh
# Database backups (#249).
#   backup.sh loop   every day at BACKUP_HOUR (default 3, server time)
#   backup.sh once   one backup now
# Keeps BACKUP_KEEP_DAYS (default 7) in /backups. When BACKUP_REMOTE is set
# (an rclone remote and path, e.g. offsite:aresocial-backups, configured
# with RCLONE_CONFIG_* variables in backup.env), each file is copied there too.
# When BACKUP_PING_URL is set, it is called after each complete success.
set -eu

KEEP_DAYS="${BACKUP_KEEP_DAYS:-7}"
# Without a leading zero, or the shell would read 08 and 09 as octal.
HOUR="${BACKUP_HOUR:-3}"
HOUR="${HOUR#0}"
HOUR="${HOUR:-0}"

# Any failed step must stop this, which `set -e` does only while the function
# isn't called as part of `||`, `&&` or `if`. Hence its own process (`run`).
backup() {
  file="/backups/aresocial-$(date +%Y%m%d-%H%M%S).dump"
  echo "$(date) backing up to $file"
  # Left by an interrupted run. A newer one may be a backup still running.
  find /backups -name 'aresocial-*.dump.partial' -mmin +1440 -delete
  trap 'rm -f "$file.partial"' EXIT
  # Custom format: compressed, and pg_restore can restore it selectively.
  pg_dump --format=custom --no-owner --file="$file.partial"
  # Reads the whole dump without a database. `--list` reads only its start,
  # and accepts a file that was cut short.
  pg_restore --file=/dev/null "$file.partial"
  mv "$file.partial" "$file"
  find /backups -name 'aresocial-*.dump' -mtime +"$KEEP_DAYS" -delete
  if [ -n "${BACKUP_REMOTE:-}" ]; then
    rclone copy "$file" "$BACKUP_REMOTE"
    echo "$(date) copied to $BACKUP_REMOTE"
    rclone delete "$BACKUP_REMOTE" --min-age "${KEEP_DAYS}d" --include 'aresocial-*.dump' ||
      echo "$(date) warning: old copies on the remote were not deleted"
  fi
  if [ -n "${BACKUP_PING_URL:-}" ]; then
    # The address works like a password, so wget's own errors stay hidden.
    timeout 30 wget -q -O /dev/null "$BACKUP_PING_URL" 2>/dev/null ||
      echo "$(date) warning: the success ping failed"
  fi
  echo "$(date) done"
}

case "${1:-loop}" in
  run) backup ;; # internal, see backup()
  once) "$0" run || { echo "$(date) backup FAILED"; exit 1; } ;;
  loop)
    while true; do
      # Seconds until the next HOUR:00, again without leading zeros.
      h=$(date +%H); m=$(date +%M); s=$(date +%S)
      since_midnight=$(( ${h#0} * 3600 + ${m#0} * 60 + ${s#0} ))
      wait=$(( HOUR * 3600 - since_midnight ))
      [ "$wait" -le 0 ] && wait=$(( wait + 86400 ))
      sleep "$wait"
      "$0" once || true # already reported; try again the next night
    done
    ;;
  *) echo "usage: backup.sh loop|once" >&2; exit 2 ;;
esac
